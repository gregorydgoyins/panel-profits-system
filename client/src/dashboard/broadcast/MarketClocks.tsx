import styles from './MarketClocks.module.css';

interface MarketClock {
  market: string;
  timezone: string;
  status: 'open' | 'closed' | 'pre' | 'after';
}

const PLACEHOLDER_CLOCKS: MarketClock[] = [
  { market: 'NYC', timezone: 'ET', status: 'open' },
  { market: 'LON', timezone: 'GMT', status: 'closed' },
  { market: 'TYO', timezone: 'JST', status: 'closed' },
  { market: 'HKG', timezone: 'HKT', status: 'closed' },
  { market: 'SYD', timezone: 'AEST', status: 'closed' },
];

export function MarketClocks() {
  return (
    <section className={styles.strip}>
      {PLACEHOLDER_CLOCKS.map((clock) => (
        <div key={clock.market} className={styles.clock}>
          <span className={styles.market}>{clock.market}</span>
          <span className={styles.time}>--:--</span>
          <span className={`${styles.status} ${styles[clock.status]}`}>
            {clock.status.toUpperCase()}
          </span>
        </div>
      ))}
    </section>
  );
}
