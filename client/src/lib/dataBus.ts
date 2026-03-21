import { api } from './api';

export const DataBus = {
  health: () => api.get('/health'),

  marketMovers: () => api.get('/engine/movers'),
  comicOfDay: () => api.get('/engine/comic-of-day'),

  ce50: (ticker) => api.get('/engine/ce50/' + ticker),
  ppix: (ticker) => api.get('/engine/ppix/' + ticker),

  hero: (name) => api.get('/cards/hero/' + name),
  issue: (id) => api.get('/cards/issue/' + id),
  publisher: (p) => api.get('/cards/publisher/' + p),

  latestSales: () => api.get('/engine/latest-sales'),
  latestNews: () => api.get('/news/latest'),

  variantSpotlight: () => api.get('/engine/variant'),
  tickerLegend: () => api.get('/engine/ticker-legend')
};
