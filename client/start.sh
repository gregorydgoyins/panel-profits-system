#!/bin/bash

# Kill leftovers
pkill -f node || true
pkill -f vite || true

# Start backend
(cd server && node index.js &) 

# Start frontend
(cd client && npm install --silent && npm run dev -- --host 0.0.0.0 --port 5173)
