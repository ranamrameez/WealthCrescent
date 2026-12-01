import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { appearanceChoices, cashCurrencyChoices, configuredAppDefaults, validateAppDefaults } from '../config/appDefaults';
import type { Appearance } from '../types/workbook';
import '../main.css';
import '../themes/index.css';

const labels: Record<keyof typeof appearanceChoices, string> = {
  theme: 'Appearance mode', font: 'Font', fontSize: 'Text size', colorTheme: 'Color theme',
  density: 'Card density', numberDisplay: 'Number display', dateFormat: 'Date format',
};
const configPath = 'webapp/src/config/app-defaults.json';
const githubEdit = 'https://github.com/ranamrameez/WealthCrescent/edit/main/' + configPath;

function DefaultsAdmin() {
  const [draft, setDraft] = useState(configuredAppDefaults);
  const error = validateAppDefaults(draft);
  const serialized = JSON.stringify(draft, null, 2) + '\n';
  function updateAppearance(patch: Partial<Appearance>) {
    setDraft(current => ({ ...current, appearance: { ...current.appearance, ...patch } }));
  }

  function download() {
    if (error) return;
    const url = URL.createObjectURL(new Blob([serialized], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'app-defaults.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <main className="stack-md" style={{ maxWidth: 720, margin: '0 auto', padding: '24px 16px' }}>
    <p><a href={import.meta.env.BASE_URL}>WealthCrescent</a></p>
    <h1>App defaults</h1>
    <p>Edit the defaults used by new accounts and settings resets. Publish changes through a GitHub pull request.</p>
    <fieldset className="card stack-sm" style={{ padding: 16 }}>
      <legend>Appearance</legend>
      {Object.entries(appearanceChoices).map(([name, values]) => {
        const field = name as keyof typeof appearanceChoices;
        return <label className="stack-xs" key={field}>{labels[field]}
          <select value={draft.appearance[field]} onChange={event => updateAppearance({ [field]: event.target.value })}>
            {values.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>;
      })}
      <label><input type="checkbox" checked={draft.appearance.fabAlwaysOpen ?? false}
        onChange={event => updateAppearance({ fabAlwaysOpen: event.target.checked })} /> Keep quick actions open</label>
    </fieldset>
    <fieldset className="card stack-sm" style={{ padding: 16 }}>
      <legend>Transaction defaults</legend>
      <label className="stack-xs">Default transfer description
        <input value={draft.appearance.transferDefaultDescription} maxLength={120}
          onChange={event => updateAppearance({ transferDefaultDescription: event.target.value })} />
      </label>
      <label className="stack-xs">Default Cash currency
        <select value={draft.cash.defaultCurrency} onChange={event => setDraft(current => ({
          ...current, cash: { defaultCurrency: event.target.value },
        }))}>
          {cashCurrencyChoices.map(code => <option key={code}>{code}</option>)}
        </select>
      </label>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    <label className="stack-xs">Configuration JSON
      <textarea readOnly value={serialized} rows={10} style={{ width: '100%' }} />
    </label>
    <div className="row gap-sm">
      <button className="btn" type="button" onClick={download} disabled={!!error}>Download configuration</button>
      <a className="btn secondary" href={githubEdit}>Open configuration in GitHub</a>
      <button className="btn secondary" type="button" onClick={() => setDraft(configuredAppDefaults)}>Reset draft</button>
    </div>
  </main>;
}

createRoot(document.getElementById('root')!).render(<DefaultsAdmin />);
