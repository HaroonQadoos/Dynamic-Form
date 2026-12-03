import type { FormSettings } from '@dynamic-form/shared';
import { cardClass, inputClass } from '../../components/ui/styles';
import { Labeled, Toggle } from './config/inputs';

/** datetime-local works in local time without zone; convert to/from ISO. */
const toLocalInput = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function SettingsPanel({ settings, onChange }: { settings: FormSettings; onChange: (s: FormSettings) => void }) {
  return (
    <div className={`${cardClass} space-y-5`}>
      <Toggle label="Accepting responses" checked={settings.acceptingResponses} onChange={(acceptingResponses) => onChange({ ...settings, acceptingResponses })} />
      <Toggle
        label="Limit to one response per person (by IP address)"
        checked={settings.limitOneResponsePerUser}
        onChange={(limitOneResponsePerUser) => onChange({ ...settings, limitOneResponsePerUser })}
      />
      <Labeled label="Stop accepting responses at (optional)">
        <input
          type="datetime-local"
          className={`${inputClass} sm:max-w-xs`}
          value={toLocalInput(settings.closeAt)}
          onChange={(e) => onChange({ ...settings, closeAt: e.target.value ? new Date(e.target.value).toISOString() : undefined })}
        />
      </Labeled>
      <Labeled label="Confirmation message">
        <textarea
          rows={3}
          className={inputClass}
          value={settings.confirmationMessage}
          onChange={(e) => onChange({ ...settings, confirmationMessage: e.target.value })}
        />
      </Labeled>
      <p className="text-xs text-slate-500">Settings take effect for respondents when you publish.</p>
    </div>
  );
}
