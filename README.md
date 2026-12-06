# Railway Route Planner

An interactive freight and passenger planning workspace for rail, road and water. Select an alternative on the map or in the route list to compare distance, travel time and individual legs.

## Local preview

On Windows, double-click **Preview.cmd** in the project directory. This builds the current version and starts or reuses the project's static preview at **http://127.0.0.1:43871/**. Refresh the same address after rebuilding. The preview listens on loopback and does not depend on a development watcher. If another program occupies the configured port, the launcher reports the conflict.

For hot-reload development, use `npm ci` and `npm run dev` with Node.js 24. Development uses port 43873. Run `npm test` for the routing checks and `npm run build` for a production build. The preview keeps previous hashed assets available to tabs that were already open.

## Datasets and editing

- **Riverport Corridor** is a simulated teaching network. From Westhaven Terminal to Eastport Terminal, rail and road total 102 km and 120 minutes. Rail alone totals 120 km and 110 minutes. Closing Riverside Interchange in the Network editor removes the shorter option.
- **Beijing–Shanghai Network** represents two passenger rail corridors by their published endpoints and lengths. Tianjin via Beijing South to Shanghai Hongqiao totals 1,438 km in this model. The Sources view links to the original records. Intermediate mileage and service times are not included.
- Network edits persist in IndexedDB for the current browser origin. Export and import JSON snapshots to move them between browsers or ports. A copied query link reproduces a query on the base dataset.

## Interaction references

The map highlights the selected route and labels alternatives, following the interaction described in [Google Maps directions](https://support.google.com/maps/answer/144339?hl=en-GB). Selectable mode alternatives and leg-level inspection also draw on [Digitransit UI](https://github.com/HSLdevcom/digitransit-ui) and [Transit's trip planner](https://help.transitapp.com/article/93-how-to-use-transit). The artwork, components and routing engine in this repository are implemented for this project.
