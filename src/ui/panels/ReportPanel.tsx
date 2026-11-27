import { useState } from 'react';
import { appraise, creditLimit, equipmentValue, modelKey } from '../../sim/economy';
import { avgGrade, getModel, ounces, resourceReport, type ResourceClass } from '../../sim/estimate';
import { REGIONS } from '../../sim/regions';
import type { GameState, Property } from '../../sim/state';
import { grade, money, oz } from '../format';
import { Help } from '../Help';
import { store } from '../store';
import { Sparkline } from './TopBar';

export function ReportPanel({ s, p }: { s: GameState; p: Property }) {
  const [confirmSell, setConfirmSell] = useState(false);
  const model = getModel(modelKey(p), p.knowledge);
  const r = resourceReport(model, p.mine.cutoff, p.mine);
  const value = appraise(p, s.goldPrice);
  const L = p.ledger;
  const pnl = L.revenue - L.land - L.explore - L.capex - L.opex;
  const row = (name: string, c: ResourceClass, pm: string) => (
    <tr>
      <td>{name}</td>
      <td>{Math.round(c.tonnes / 1000).toLocaleString()}k t</td>
      <td>{grade(avgGrade(c))}</td>
      <td>
        {oz(ounces(c))} <span className="muted small">{pm}</span>
      </td>
    </tr>
  );
  return (
    <div className="panel">
      <h3>{p.name}</h3>
      <div className="muted small">
        {REGIONS[p.region].name} · bought day {p.boughtDay} for {money(p.purchasePrice)}
      </div>
      <h4>
        Resource <span className="muted small">· cutoff {grade(p.mine.cutoff)}</span>
        <Help title="Resource estimate">
          <p>
            <b>Measured</b> blocks have been sampled directly. <b>Indicated</b> (±25%) and <b>Inferred</b> (±60%) are interpolated
            between samples: drill more to firm them up.
          </p>
          <p>Only blocks your estimate puts above the cutoff grade (set on the Mine tab) are counted.</p>
          <p>In-situ value is all the gold in the table at today's price, before mining costs and recovery losses.</p>
        </Help>
      </h4>
      <table className="res">
        <thead>
          <tr>
            <th>Class</th>
            <th>Tonnes</th>
            <th>Grade</th>
            <th>Gold</th>
          </tr>
        </thead>
        <tbody>
          {row('Measured', r.measured, '')}
          {row('Indicated', r.indicated, '±25%')}
          {row('Inferred', r.inferred, '±60%')}
        </tbody>
      </table>
      <div className="small">
        <span className="muted">In-situ value:</span> {money((ounces(r.measured) + ounces(r.indicated) + ounces(r.inferred)) * s.goldPrice)}
      </div>
      <h4>Ledger</h4>
      <div className="kv">
        <span>Land</span>
        <span>{money(-L.land)}</span>
        <span>Exploration</span>
        <span>{money(-L.explore)}</span>
        <span>Capital</span>
        <span>{money(-L.capex)}</span>
        <span>Operating</span>
        <span>{money(-L.opex)}</span>
        <span>Gold produced</span>
        <span className="pos">{money(L.revenue)}</span>
        <span>
          <b>Project P&amp;L</b>
        </span>
        <span className={pnl >= 0 ? 'pos' : 'neg'}>
          <b>{money(pnl)}</b>
        </span>
      </div>
      <h4>
        Sell the claim
        <Help title="Selling a claim">
          <p>Buyers price the claim on the data you have gathered: proving up more gold raises the offer.</p>
          <p>
            Owned equipment is sold with it. Your permit bond comes back in full if you never dug; once you have mined or sunk a shaft, only
            half is refunded.
          </p>
        </Help>
      </h4>
      <div className="small">
        Offer <b>{money(value, false)}</b>
        {equipmentValue(p) > 0 && <> + {money(equipmentValue(p))} equipment</>}
        {p.bond > 0 && <> + bond</>}
      </div>
      {!confirmSell ? (
        <button className="secondary" onClick={() => setConfirmSell(true)}>
          Sell {p.name}…
        </button>
      ) : (
        <div className="row">
          <button
            className="danger"
            onClick={() => {
              store.dispatch({ type: 'sellProperty', propId: p.id });
              setConfirmSell(false);
            }}
          >
            Confirm sale
          </button>
          <button className="secondary" onClick={() => setConfirmSell(false)}>
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

export function BankPanel({ s }: { s: GameState }) {
  const [amt, setAmt] = useState(50000);
  const limit = creditLimit(s);
  return (
    <div className="panel">
      <h3>
        Bank &amp; Bullion
        <Help title="Selling gold">
          <p>Gold you hold is only worth something once you sell it. Holding is a bet that the price will rise.</p>
          <p>
            <b>Auto-sell</b> sells every ounce the mill pours at that day's price.
          </p>
        </Help>
      </h3>
      <div className="kv">
        <span>Gold price</span>
        <span>${s.goldPrice.toFixed(2)}/oz</span>
        <span>Gold held</span>
        <span>
          {oz(s.goldOz)} ≈ {money(s.goldOz * s.goldPrice)}
        </span>
      </div>
      <div className="small muted">Gold price</div>
      <Sparkline data={s.priceHistory} width={300} height={60} />
      <div className="small muted">Net worth</div>
      <Sparkline data={s.netWorthHistory ?? []} width={300} height={60} window={0} />
      <label className="row small" title="Sell every ounce the mill pours at that day's price">
        <input type="checkbox" checked={!!s.autoSellGold} onChange={(e) => store.dispatch({ type: 'setAutoSell', on: e.target.checked })} /> Auto-sell gold
      </label>
      <div className="row">
        <button data-tut="sell-gold" disabled={s.goldOz <= 0} onClick={() => store.dispatch({ type: 'sellGold', oz: s.goldOz })}>
          Sell all gold
        </button>
        <button className="secondary" disabled={s.goldOz < 10} onClick={() => store.dispatch({ type: 'sellGold', oz: Math.floor(s.goldOz / 2) })}>
          Sell half
        </button>
      </div>
      <h4>
        Loans <span className="muted small">· 9% APR</span>
        <Help title="Loans">
          <p>The bank lends against your equipment and proven resources. Drill out a deposit to raise your credit limit.</p>
          <p>Interest accrues on what you owe; repay any time.</p>
        </Help>
      </h4>
      <div className="kv">
        <span>Owed</span>
        <span className={s.loan > 0 ? 'neg' : ''}>{money(s.loan, false)}</span>
        <span>Credit limit</span>
        <span>{money(limit, false)}</span>
      </div>
      <div className="row">
        <input type="number" step={10000} min={0} value={amt} onChange={(e) => setAmt(Math.max(0, Number(e.target.value)))} />
        <button onClick={() => store.dispatch({ type: 'borrow', amount: amt })}>Borrow</button>
        <button className="secondary" onClick={() => store.dispatch({ type: 'repay', amount: amt })}>
          Repay
        </button>
      </div>
    </div>
  );
}
