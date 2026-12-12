# Dashboard Documentation
## Overview
### Features:
- Header providing legend for what different safety badges mean
- Short message notifying user of connection to the backend system(Cosmos)
- Three different cards, each displaying the required info for each sensor location on the canal
- These cards also include a sensor health notice, after 6 minutes of no new data form one of the sensors, that sensor's health status will read as not connected
- A trend chart section that displays the average ice thickness, surface temperature, and external temperature for each device over the past hour
- A small footer at the bottom of the page to display mock contact information for a NCC safety office

### Technologies:
- Flask was used because of its ease of use when creating API's
- Azure-cosmos SDK was used to streamline creating a connection to the azure cosmos database
- Flask-sock was used for the creation of the web-socket connection between the javascript and Flask file
- apscheduler was used automatically poll the cosmos database for new data every 30 seconds
- Flask-cors is used to allow cross origin requests to be made
- gunicorn is required for Flask to serve index.html when hosted by Azure App Service
- dotenv for local deployments that have to read a .env file for environment variables

---
## Prerequisites
- Sensor simulation script (included in other repo)
- Azure IoT hub setup
- Azure Stream Analytics job created
- Azure Cosmos DB created

---
## Configuration
- requirements.txt with all previously listed technologies included
- .env file with correct connection string, cosmos db name, and container name (if deploying locally)

---
## API Endpoints
### "/"
- Serves the index.html file when app.py is launched
- Example: App service domian now displays html content

### "/api/polled-data"
- Packages data returned by the background poller at the time of polling, this providesdata to the front end card
- Example: {
    "documentId": "north-sensor-2026-12-12T17:40:00.0000000Z",
    "location": "north-sensor",
    "AvgIceThickness": 31.03,
    "MinIceThickness": 30.99,
    "MaxIceThickness": 31.06,
    "AvgSurfaceTemp": 1.68,
    "MinSurfaceTemp": 1.28,
    "MaxSurfaceTemp": 2,
    "MaxSnowThickness": 1.89,
    "AvgAirTemp": -2.3,
    "ReadingCount": 30,
    "Safe": 0,
    "Caution": 0,
    "Unsafe": 1,
    "id": "north-sensor-2026-12-12T17:40:00.0000000Z",
    "_rid": "UMNAAPaPLAgBAAAAAAAAAA==",
    "_self": "dbs/UMNAAA==/colls/UMNAAPaPLAg=/docs/UMNAAPaPLAgBAAAAAAAAAA==/",
    "_etag": "\"17001a56-0000-6100-0000-6b1d86f80000\"",
    "_attachments": "attachments/",
    "_ts": 1797097208
}

### "/api/last-hour"
- Queries and packages all new data from and the previous hour of the sensors performing readings
- Example: [
    {
        "documentId": "north-sensor-2026-12-12T17:40:00.0000000Z",
        "location": "north-sensor",
        "AvgIceThickness": 31.03,
        "MinIceThickness": 30.99,
        "MaxIceThickness": 31.06,
        "AvgSurfaceTemp": 1.68,
        "MinSurfaceTemp": 1.28,
        "MaxSurfaceTemp": 2,
        "MaxSnowThickness": 1.89,
        "AvgAirTemp": -2.3,
        "ReadingCount": 30,
        "Safe": 0,
        "Caution": 0,
        "Unsafe": 1,
        "id": "north-sensor-2026-12-12T17:40:00.0000000Z",
        "_rid": "UMNAAPaPLAgBAAAAAAAAAA==",
        "_self": "dbs/UMNAAA==/colls/UMNAAPaPLAg=/docs/UMNAAPaPLAgBAAAAAAAAAA==/",
        "_etag": "\"17001a56-0000-6100-0000-6b1d86f80000\"",
        "_attachments": "attachments/",
        "_ts": 1797097208
    },
    {
        "documentId": "north-sensor-2026-12-12T17:45:00.0000000Z",
        "location": "north-sensor",
        "AvgIceThickness": 31.06,
        "MinIceThickness": 31.02,
        "MaxIceThickness": 31.11,
        "AvgSurfaceTemp": 1.66,
        "MinSurfaceTemp": 1.45,
        "MaxSurfaceTemp": 1.89,
        "MaxSnowThickness": 1.95,
        "AvgAirTemp": -2,
        "ReadingCount": 29,
        "Safe": 0,
        "Caution": 0,
        "Unsafe": 1,
        "id": "north-sensor-2026-12-12T17:45:00.0000000Z",
        "_rid": "UMNAAPaPLAgFAAAAAAAAAA==",
        "_self": "dbs/UMNAAA==/colls/UMNAAPaPLAg=/docs/UMNAAPaPLAgFAAAAAAAAAA==/",
        "_etag": "\"17004458-0000-6100-0000-6b1d88210000\"",
        "_attachments": "attachments/",
        "_ts": 1797097505
    },
    {
        "documentId": "north-sensor-2026-12-12T17:50:00.0000000Z",
        "location": "north-sensor",
        "AvgIceThickness": 31.06,
        "MinIceThickness": 31.01,
        "MaxIceThickness": 31.11,
        "AvgSurfaceTemp": 1.54,
        "MinSurfaceTemp": 1.39,
        "MaxSurfaceTemp": 1.7,
        "MaxSnowThickness": 2.04,
        "AvgAirTemp": -1.92,
        "ReadingCount": 30,
        "Safe": 0,
        "Caution": 0,
        "Unsafe": 1,
        "id": "north-sensor-2026-12-12T17:50:00.0000000Z",
        "_rid": "UMNAAPaPLAgIAAAAAAAAAA==",
        "_self": "dbs/UMNAAA==/colls/UMNAAPaPLAg=/docs/UMNAAPaPLAgIAAAAAAAAAA==/",
        "_etag": "\"1700a359-0000-6100-0000-6b1d894d0000\"",
        "_attachments": "attachments/",
        "_ts": 1797097805
    },
    {
        "documentId": "north-sensor-2026-12-12T17:55:00.0000000Z",
        "location": "north-sensor",
        "AvgIceThickness": 31.04,
        "MinIceThickness": 31.04,
        "MaxIceThickness": 31.04,
        "AvgSurfaceTemp": 1.42,
        "MinSurfaceTemp": 1.35,
        "MaxSurfaceTemp": 1.48,
        "MaxSnowThickness": 2.03,
        "AvgAirTemp": -1.86,
        "ReadingCount": 3,
        "Safe": 0,
        "Caution": 0,
        "Unsafe": 1,
        "id": "north-sensor-2026-12-12T17:55:00.0000000Z",
        "_rid": "UMNAAPaPLAgLAAAAAAAAAA==",
        "_self": "dbs/UMNAAA==/colls/UMNAAPaPLAg=/docs/UMNAAPaPLAgLAAAAAAAAAA==/",
        "_etag": "\"1700815b-0000-6100-0000-6b1d8a7a0000\"",
        "_attachments": "attachments/",
        "_ts": 1797098106
    }
    {...Json for each 5 minute interval until the current time}
    ]

---
## Setup for dashboard on Azure App Service
1. Clone dashboard repository at https://github.com/ConnorD3/rideau-canal-dashboard.
2. Set environment variables in your app service with the names of those in the repo's .env.example file, but for the values actually enter the required connection string, database name and container name.
3. Under Stack settings in the app service configuration blade, make sure the stack is set to python and version set to 3.15. in the startup command section put gunicorn --bind=0.0.0.0:8000 --workers=1 --threads=8 app:app.
4. In deployment center blade, sync the settings with the dashboard fork on github. After saving the app should deploy cleanly.

---
## Dashboard Features
- Updates to canal conditions update in real time(every 30 seconds) utilizing an open websocket connection to allow the API to push updated data as it arrives.
- Indicators that tell a user where it is and in not safe to go skating on the canal.
- Charts with historical temp and ice data for each sensor location.

## Common issues and fixes
- If deploying locally, ensure environment variables are not wrapped in quotations.
- If changing over from local deployment, enure you switch .env variables to ones stored in Azure, make sure you add a gunicorn startup command to App Service, as index.html will not be served to the public domain otherwise.
