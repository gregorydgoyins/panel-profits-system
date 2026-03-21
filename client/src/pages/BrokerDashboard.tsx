import { useEffect, useState } from 'react';

/**
 * Server gate call
 */
async function checkBrokerAccess(brokerId: string) {
  const res = await fetch(`/api/broker/gate?brokerId=${brokerId}`);

  if (!res.ok) {
    return { allowed: false };
  }

  return res.json();
}

/**
 * Broker Dashboard Page
 */
export default function BrokerDashboard() {
  // TODO: replace this with the real broker ID source
  // (auth user, profile, session, etc.)
  const brokerId = 'CURRENT_BROKER_ID';

  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    async function runGate() {
      if (!brokerId) {
        setAllowed(false);
        return;
      }

      const result = await checkBrokerAccess(brokerId);
      setAllowed(result.allowed === true);
    }

    runGate();
  }, [brokerId]);

  if (allowed === null) {
    return <div>Checking broker access…</div>;
  }

  if (!allowed) {
    return <div>Broker access inactive or unavailable.</div>;
  }

  return (
    <div className="broker-dashboard">
      <h1>Broker Dashboard</h1>

      {/* Broker-only content goes here */}
      <p>Welcome. Broker access confirmed.</p>
    </div>
  );
}
