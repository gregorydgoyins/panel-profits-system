import { useEffect, useState } from 'react';
import { DataBus } from '../lib/dataBus';

export function useMarketMovers() {
  const [d,set]=useState(null);
  useEffect(()=>{DataBus.marketMovers().then(set)},[]);
  return d;
}

export function useComicOfDay() {
  const [d,set]=useState(null);
  useEffect(()=>{DataBus.comicOfDay().then(set)},[]);
  return d;
}

export function useCE50(ticker) {
  const [d,set]=useState(null);
  useEffect(()=>{DataBus.ce50(ticker).then(set)},[ticker]);
  return d;
}

export function usePPIX(ticker) {
  const [d,set]=useState(null);
  useEffect(()=>{DataBus.ppix(ticker).then(set)},[ticker]);
  return d;
}

export function useHeroCard(name) {
  const [d,set]=useState(null);
  useEffect(()=>{DataBus.hero(name).then(set)},[name]);
  return d;
}

export function useIssueMetrics(id) {
  const [d,set]=useState(null);
  useEffect(()=>{DataBus.issue(id).then(set)},[id]);
  return d;
}

export function useLatestSales() {
  const [d,set]=useState(null);
  useEffect(()=>{DataBus.latestSales().then(set)},[]);
  return d;
}

export function useVariantSpotlight() {
  const [d,set]=useState(null);
  useEffect(()=>{DataBus.variantSpotlight().then(set)},[]);
  return d;
}

export function useTickerLegend() {
  const [d,set]=useState(null);
  useEffect(()=>{DataBus.tickerLegend().then(set)},[]);
  return d;
}
