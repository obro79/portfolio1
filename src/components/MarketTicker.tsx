import { useEffect, useState } from 'react';
import SectionHeader from './SectionHeader';

interface Quote {
  price: number;
  open: number;
  direction: string;
}

const RETRY_MS = 3000;
const PRODUCTS = ['BTC-USD', 'ETH-USD', 'SOL-USD', 'DOGE-USD'];

function parsePrice(input: unknown) {
  if (typeof input !== 'number' && typeof input !== 'string') return;
  const value = Number(input);
  if (value > 0 && Number.isFinite(value)) return value;
}

function formatPrice(value: number) {
  const digits = value < 1 ? 5 : 2;
  return '$' + value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export default function MarketTicker() {
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [status, setStatus] = useState('Connecting');

  useEffect(() => {
    let socket: WebSocket | undefined;
    let timer: number;
    let stopped = false;
    let delay = RETRY_MS;

    function reconnect() {
      window.clearTimeout(timer);
      if (stopped) return;
      setStatus('Reconnecting');
      setQuotes({});
      timer = window.setTimeout(connect, delay);
      delay = Math.min(delay * 2, 60000);
    }

    function connect() {
      let ws: WebSocket;
      try {
        ws = new WebSocket('wss://ws-feed.exchange.coinbase.com');
      } catch {
        reconnect();
        return;
      }
      socket = ws;
      timer = window.setTimeout(() => ws.close(), 20000);
      ws.onopen = () => {
        if (stopped) return ws.close();
        ws.send(JSON.stringify({ type: 'subscribe', product_ids: PRODUCTS, channels: ['ticker'] }));
      };
      ws.onmessage = (event) => {
        if (stopped) return;
        let data;
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }
        if (data?.type === 'error') ws.close();
        if (data?.type !== 'ticker' || !PRODUCTS.includes(data.product_id)) return;
        const id = data.product_id;
        const price = parsePrice(data.price);
        const open = parsePrice(data.open_24h);
        if (!price || !open) return;

        window.clearTimeout(timer);
        timer = window.setTimeout(() => ws.close(), 60000);
        delay = RETRY_MS;
        setStatus('Live');
        setQuotes((prev) => {
          const last = prev[id]?.price ?? price;
          const direction = price > last ? 'up' : price < last ? 'down' : '';
          return { ...prev, [id]: { price, open, direction } };
        });
      };
      ws.onerror = () => ws.close();
      ws.onclose = reconnect;
    }

    // A hidden portfolio can resume with its previous state after a terminal demo.
    setStatus('Connecting');
    setQuotes({});
    connect();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      // A connection in progress closes in onopen, before subscribing.
      if (socket?.readyState === WebSocket.OPEN) socket.close();
    };
  }, []);

  return (
    <div className="market-section">
      <SectionHeader title="Live Markets" command="run flux" />
      <div className="activity-meta">
        <span>Coinbase Exchange · USD</span>
        <span role="status" className="feed-state" data-live={status === 'Live'}>{status}</span>
      </div>
      <div className="market-scroll" role="region" aria-label="Market quotes" tabIndex={0}>
        <table className="market-table" aria-label="Coinbase prices in US dollars">
          <thead>
            <tr>
              <th scope="col">Asset</th>
              <th scope="col">Price</th>
              <th scope="col">24h open</th>
              <th scope="col">24h %</th>
            </tr>
          </thead>
          <tbody>
            {PRODUCTS.map((id) => {
              const quote = quotes[id];
              const change = quote ? (quote.price / quote.open - 1) * 100 : null;
              return (
                <tr key={id}>
                  <th scope="row">{id.split('-')[0]}</th>
                  <td className={quote?.direction}>{quote ? formatPrice(quote.price) : '—'}</td>
                  <td>{quote ? formatPrice(quote.open) : '—'}</td>
                  <td className={change ? (change > 0 ? 'up' : 'down') : ''}>
                    {change === null ? '—' : `${change > 0 ? '+' : ''}${change.toFixed(2)}%`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
