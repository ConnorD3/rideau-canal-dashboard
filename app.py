import os
import time
import json
import threading
from flask_cors import CORS
from datetime import datetime, timedelta, timezone
from flask import Flask, jsonify
from flask_sock import Sock
from dotenv import load_dotenv
from azure.cosmos import CosmosClient
from apscheduler.schedulers.background import BackgroundScheduler

load_dotenv()

app = Flask(__name__, static_folder="public", static_url_path="")
CORS(app)
sock = Sock(app)

COSMOS_CONN_STRING = os.environ["COSMOS_CONN_STRING"]
DB_NAME = os.environ["COSMOS_DB"]
CONTAINER_NAME = os.environ["CONTAINER_NAME"]

# Initialize using from_connection_string since COSMOS_CONN_STRING is a connection string
client = CosmosClient.from_connection_string(COSMOS_CONN_STRING)
database = client.get_database_client(DB_NAME)
container = database.get_container_client(CONTAINER_NAME)

last_poll_timestamp = int(time.time())
latest_polled_items = []

# Track connected WebSocket clients safely across threads
connected_clients = set()
clients_lock = threading.Lock()

@app.route("/")
def serve_frontend():
    return app.send_static_file("index.html")


def broadcast_to_clients(message_dict):
    """Pushes a JSON payload to all currently connected JS WebSocket clients."""
    payload = json.dumps(message_dict)
    dead_clients = set()

    with clients_lock:
        for ws in connected_clients:
            try:
                ws.send(payload)
            except Exception:
                dead_clients.add(ws)

        connected_clients.difference_update(dead_clients)


def poll_cosmos_for_new_data():
    """Background task that runs every 30 seconds to fetch newly added/updated items."""
    global last_poll_timestamp, latest_polled_items

    current_timestamp = int(time.time())

    # Cosmos DB automatically maintains a `_ts` (Unix epoch seconds) property on every item
    query = "SELECT * FROM c WHERE c._ts > @last_ts"
    parameters = [{"name": "@last_ts", "value": last_poll_timestamp}]

    try:
        items = list(container.query_items(
            query=query,
            parameters=parameters,
            enable_cross_partition_query=True
        ))

        if items:
            print(f"[{datetime.now()}] Found {len(items)} new items.")
            latest_polled_items.extend(items)
            # Keep only the most recent 100 items in memory to prevent memory leaks
            latest_polled_items = latest_polled_items[-100:]

            # Push new items to all active WebSocket clients
            broadcast_to_clients({
                "type": "new_cosmos_data",
                "timestamp": current_timestamp,
                "count": len(items),
                "items": items
            })

        last_poll_timestamp = current_timestamp

    except Exception as e:
        print(f"Error polling Cosmos DB: {e}")


# --- Start Background Scheduler ---
scheduler = BackgroundScheduler()
scheduler.add_job(func=poll_cosmos_for_new_data, trigger="interval", seconds=30)
scheduler.start()


# --- WebSocket Endpoint ---

@sock.route("/ws")
def websocket_endpoint(ws):
    """Handles incoming JS WebSocket connections."""
    with clients_lock:
        connected_clients.add(ws)
    print(f"WebSocket client connected. Total: {len(connected_clients)}")

    try:
        while True:
            data = ws.receive()
            if data is None:
                break
    except Exception:
        pass
    finally:
        with clients_lock:
            connected_clients.discard(ws)
        print(f"WebSocket client disconnected. Total: {len(connected_clients)}")


# --- REST Endpoints ---

@app.route("/api/polled-data", methods=["GET"])
def get_polled_data():
    """Returns data captured by the 30-second background poller."""
    return jsonify({
        "last_checked_unix": last_poll_timestamp,
        "count": len(latest_polled_items),
        "items": latest_polled_items
    }), 200


@app.route("/api/last-hour", methods=["GET"])
def get_last_hour_data():
    """Queries Cosmos DB directly for all items created/modified within the last hour."""
    one_hour_ago_unix = int((datetime.now(timezone.utc) - timedelta(hours=1)).timestamp())

    query = "SELECT * FROM c WHERE c._ts >= @one_hour_ago"
    parameters = [{"name": "@one_hour_ago", "value": one_hour_ago_unix}]

    try:
        items = list(container.query_items(
            query=query,
            parameters=parameters,
            enable_cross_partition_query=True
        ))
        return jsonify({
            "count": len(items),
            "items": items
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    # use_reloader=False prevents APScheduler from running twice in debug mode
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True, use_reloader=False)
