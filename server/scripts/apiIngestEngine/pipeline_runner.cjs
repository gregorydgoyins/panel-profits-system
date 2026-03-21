'use strict';

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const STATE_FILE    = path.join(__dirname, 'batch_state.json');
const INGEST_SCRIPT  = path.join(__dirname, 'batch_ingest.js');
const LOAD_SCRIPT    = path.join(__dirname, 'load_batch.js');
const COVER_SCRIPT   = path.join(__dirname, 'cover_scrape.cjs');
const TOTAL_SERIES   = 5562;

function getState() {
  return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
}

function log(msg) {
  const ts = new Date().toISOString();
  const line = `[${ts}] ${msg}`;
  console.log(line);
  fs.appendFileSync(path.join(__dirname, 'pipeline.log'), line + '\n');
}

function run() {
  log('=== Pipeline Runner started ===');
  let state = getState();

  while (state.lastProcessedIndex < TOTAL_SERIES) {
    const startIndex  = state.lastProcessedIndex;
    const batchNumber = Math.floor(startIndex / 100) + 1;

    log(`--- Batch ${batchNumber} | Series ${startIndex + 1}–${Math.min(startIndex + 100, TOTAL_SERIES)} ---`);

    try {
      execSync(`node ${INGEST_SCRIPT}`, { stdio: 'inherit' });
    } catch (e) {
      log(`WARN: batch_ingest exited non-zero: ${e.message}`);
    }

    state = getState();
    const completedBatch = Math.floor(state.lastProcessedIndex / 100);

    log(`Pushing batch ${completedBatch} to DB...`);
    try {
      execSync(`node ${LOAD_SCRIPT} --batch ${completedBatch}`, { stdio: 'inherit' });
      log(`Batch ${completedBatch} pushed. Total series done: ${state.lastProcessedIndex}/${TOTAL_SERIES}`);
    } catch (e) {
      log(`ERROR pushing batch ${completedBatch}: ${e.message}`);
    }

    log(`Scraping covers for batch ${completedBatch}...`);
    try {
      execSync(`node ${COVER_SCRIPT} --batch=${completedBatch}`, { stdio: 'inherit' });
      log(`Covers done for batch ${completedBatch}.`);
    } catch (e) {
      log(`WARN: cover scrape failed for batch ${completedBatch}: ${e.message}`);
    }

    execSync('sleep 3');
  }

  log('=== All series processed. Pipeline complete. ===');
}

run();
