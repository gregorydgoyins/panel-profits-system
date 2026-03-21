import styles from './WelcomeBanner.module.css';

export function WelcomeBanner() {
  return (
    <section className={styles.banner}>
      <div className={styles.content}>
        <h1 className={styles.title}>Panel Profits Terminal</h1>
        <p className={styles.subtitle}>Real-time market intelligence & analytics</p>
      </div>
      <div className={styles.status}>
        <span className={styles.statusIndicator}></span>
        <span className={styles.statusText}>LIVE</span>
      </div>
    </section>
  );
}
