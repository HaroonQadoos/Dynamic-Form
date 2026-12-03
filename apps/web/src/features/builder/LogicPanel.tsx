import { OPERATORS_BY_TYPE, VALUELESS_OPERATORS, type ConditionGroup, type Field, type Operator, type Rule } from '@dynamic-form/shared';
import { buttonClass, smallInputClass } from '../../components/ui/styles';
import { IconButton } from './config/inputs';

const OPERATOR_LABEL: Record<Operator, string> = {
  equals: 'is',
  not_equals: 'is not',
  contains: 'contains',
  not_contains: 'does not contain',
  greater_than: 'is greater than',
  less_than: 'is less than',
  is_empty: 'is empty',
  is_not_empty: 'is answered',
};

const defaultRule = (target: Field): Rule => ({ fieldKey: target.key, operator: OPERATORS_BY_TYPE[target.type][0] ?? 'is_not_empty' });

function ValueInput({ target, rule, onChange }: { target?: Field; rule: Rule; onChange: (value?: string | number) => void }) {
  if (!target || VALUELESS_OPERATORS.includes(rule.operator)) return null;
  const common = { className: `${smallInputClass} min-w-0 flex-1`, 'aria-label': 'Value' };
  if ('options' in target) {
    return (
      <select {...common} value={String(rule.value ?? '')} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">Choose…</option>
        {target.options.map((o) => (
          <option key={o.id} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  if (target.type === 'rating') {
    return (
      <select {...common} value={String(rule.value ?? '')} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">Choose…</option>
        {Array.from({ length: target.max }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
    );
  }
  const type = target.type === 'date' || target.type === 'time' ? target.type : 'text';
  return <input {...common} type={type} value={String(rule.value ?? '')} onChange={(e) => onChange(e.target.value || undefined)} />;
}

interface Props {
  conditions?: ConditionGroup;
  earlier: Field[];
  onChange: (c?: ConditionGroup) => void;
}

/** "Show this question when …" rule builder. Only earlier questions can be referenced. */
export function LogicPanel({ conditions, earlier, onChange }: Props) {
  const first = earlier[0];
  if (!first) return <p className="text-sm text-slate-500">Logic can only use questions above this one. Add or move questions first.</p>;
  if (!conditions) {
    return (
      <button type="button" className={`${buttonClass.ghost} px-2 py-1 text-brand-600`} onClick={() => onChange({ logic: 'AND', rules: [defaultRule(first)] })}>
        + Show this question only when…
      </button>
    );
  }
  const setRules = (rules: Rule[]) => onChange(rules.length ? { ...conditions, rules } : undefined);
  const updateRule = (i: number, rule: Rule) => setRules(conditions.rules.map((r, j) => (j === i ? rule : r)));
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm">
        Show when
        <select
          className={smallInputClass}
          aria-label="Match"
          value={conditions.logic}
          onChange={(e) => onChange({ ...conditions, logic: e.target.value === 'OR' ? 'OR' : 'AND' })}
        >
          <option value="AND">all</option>
          <option value="OR">any</option>
        </select>
        of these match:
      </div>
      {conditions.rules.map((rule, i) => {
        const target = earlier.find((f) => f.key === rule.fieldKey);
        const operators = target ? OPERATORS_BY_TYPE[target.type] : [];
        return (
          <div key={i} className="flex flex-wrap items-center gap-1.5 rounded-md bg-slate-50 p-2 sm:flex-nowrap">
            <select
              className={`${smallInputClass} min-w-0 flex-1`}
              aria-label="Question"
              value={target ? rule.fieldKey : ''}
              onChange={(e) => {
                const next = earlier.find((f) => f.key === e.target.value);
                if (next) updateRule(i, defaultRule(next));
              }}
            >
              {!target && <option value="">Missing question ({rule.fieldKey})</option>}
              {earlier.map((f) => (
                <option key={f.id} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
            <select
              className={smallInputClass}
              aria-label="Operator"
              value={rule.operator}
              onChange={(e) => {
                const operator = operators.find((o) => o === e.target.value) ?? rule.operator;
                updateRule(i, { ...rule, operator, value: VALUELESS_OPERATORS.includes(operator) ? undefined : rule.value });
              }}
            >
              {operators.map((op) => (
                <option key={op} value={op}>
                  {OPERATOR_LABEL[op]}
                </option>
              ))}
            </select>
            <ValueInput target={target} rule={rule} onChange={(value) => updateRule(i, { ...rule, value })} />
            <IconButton label="Remove rule" onClick={() => setRules(conditions.rules.filter((_, j) => j !== i))}>
              ✕
            </IconButton>
          </div>
        );
      })}
      <button type="button" className={`${buttonClass.ghost} px-2 py-1 text-brand-600`} onClick={() => setRules([...conditions.rules, defaultRule(first)])}>
        + Add rule
      </button>
    </div>
  );
}
