import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';

export type SeriesOption = {
  key: string;
  label: string;
  prompt: string;
};

type SeriesControlsProps = {
  directions: SeriesOption[];
  variations: SeriesOption[];
  channels: SeriesOption[];
  priceBands: SeriesOption[];
  audiences: SeriesOption[];
  seasons: SeriesOption[];
  costLevels: SeriesOption[];
  hookTypes: SeriesOption[];
  assortments: SeriesOption[];
  direction: string;
  variation: string;
  advancedEnabled: boolean;
  channel: string;
  priceBand: string;
  audience: string;
  season: string;
  costLevel: string;
  hookType: string;
  assortment: string;
  requirements: string;
  onDirectionChange: (value: string) => void;
  onVariationChange: (value: string) => void;
  onAdvancedEnabledChange: (value: boolean) => void;
  onChannelChange: (value: string) => void;
  onPriceBandChange: (value: string) => void;
  onAudienceChange: (value: string) => void;
  onSeasonChange: (value: string) => void;
  onCostLevelChange: (value: string) => void;
  onHookTypeChange: (value: string) => void;
  onAssortmentChange: (value: string) => void;
  onRequirementsChange: (value: string) => void;
};

function OptionGrid({
  options,
  value,
  onChange,
  columns = 'grid-cols-2 sm:grid-cols-3',
}: {
  options: SeriesOption[];
  value: string;
  onChange: (value: string) => void;
  columns?: string;
}) {
  return (
    <div className={`grid ${columns} gap-2`}>
      {options.map((item, index) => (
        <button
          key={`${item.key}-${index}`}
          type="button"
          onClick={() => onChange(item.key)}
          className={`min-h-[38px] rounded-lg border px-3 py-2 text-sm transition-colors ${
            value === item.key
              ? 'border-brand-500 bg-brand-50 text-brand-700'
              : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
          }`}
          title={item.prompt || item.label}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function FieldGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-gray-900">{title}</h3>
      {children}
    </div>
  );
}

export default function SeriesControls({
  directions,
  variations,
  channels,
  priceBands,
  audiences,
  seasons,
  costLevels,
  hookTypes,
  assortments,
  direction,
  variation,
  advancedEnabled,
  channel,
  priceBand,
  audience,
  season,
  costLevel,
  hookType,
  assortment,
  requirements,
  onDirectionChange,
  onVariationChange,
  onAdvancedEnabledChange,
  onChannelChange,
  onPriceBandChange,
  onAudienceChange,
  onSeasonChange,
  onCostLevelChange,
  onHookTypeChange,
  onAssortmentChange,
  onRequirementsChange,
}: SeriesControlsProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const toggleAdvanced = () => {
    const next = !advancedEnabled;
    onAdvancedEnabledChange(next);
    if (next) setAdvancedOpen(true);
  };

  return (
    <div className="card space-y-4 p-5">
      <div>
        <h3 className="font-semibold text-gray-900">爆款方向</h3>
        <p className="mt-1 text-xs text-gray-500">
          先定这组货盘的核心策略，AI 会一次生成同画布 4 个可选爆款方案。
        </p>
      </div>

      <OptionGrid options={directions} value={direction} onChange={onDirectionChange} />

      <FieldGroup title="变化幅度">
        <OptionGrid options={variations} value={variation} onChange={onVariationChange} columns="grid-cols-3" />
      </FieldGroup>

      <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
        <div className="mb-2 text-xs font-medium text-gray-500">本次会生成</div>
        <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
          {['基础走量款', '直播吸睛款', '高级质感款', '差异卖点款'].map((label) => (
            <div key={label} className="rounded border border-gray-100 bg-white px-2 py-1.5 text-center">
              {label}
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          if (advancedEnabled) setAdvancedOpen((value) => !value);
        }}
        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors ${
          advancedEnabled
            ? 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50'
            : 'border-gray-200 bg-gray-50 text-gray-500'
        }`}
      >
        <span className="flex items-center gap-2">
          <SlidersHorizontal size={16} className="text-brand-500" />
          高级爆款维度
        </span>
        <span className="flex items-center gap-2">
          <span className={`text-xs ${advancedEnabled ? 'text-brand-600' : 'text-gray-400'}`}>
            {advancedEnabled ? '已启用' : '未启用'}
          </span>
          <span
            role="switch"
            aria-checked={advancedEnabled}
            tabIndex={0}
            onClick={(event) => {
              event.stopPropagation();
              toggleAdvanced();
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                toggleAdvanced();
              }
            }}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              advancedEnabled ? 'bg-brand-500' : 'bg-gray-300'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                advancedEnabled ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </span>
          <ChevronDown size={16} className={`transition-transform ${advancedOpen && advancedEnabled ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {advancedEnabled && advancedOpen && (
        <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-3">
          <FieldGroup title="销售渠道">
            <OptionGrid options={channels} value={channel} onChange={onChannelChange} />
          </FieldGroup>
          <FieldGroup title="价格带">
            <OptionGrid options={priceBands} value={priceBand} onChange={onPriceBandChange} columns="grid-cols-2" />
          </FieldGroup>
          <FieldGroup title="目标人群">
            <OptionGrid options={audiences} value={audience} onChange={onAudienceChange} />
          </FieldGroup>
          <FieldGroup title="季节/上新节奏">
            <OptionGrid options={seasons} value={season} onChange={onSeasonChange} />
          </FieldGroup>
          <FieldGroup title="成本和工艺">
            <OptionGrid options={costLevels} value={costLevel} onChange={onCostLevelChange} columns="grid-cols-2" />
          </FieldGroup>
          <FieldGroup title="主打爆点">
            <OptionGrid options={hookTypes} value={hookType} onChange={onHookTypeChange} />
          </FieldGroup>
          <FieldGroup title="货盘结构">
            <OptionGrid options={assortments} value={assortment} onChange={onAssortmentChange} columns="grid-cols-2" />
          </FieldGroup>
        </div>
      )}

      <div>
        <h3 className="mb-2 font-semibold text-gray-900">补充要求（可选）</h3>
        <textarea
          className="input min-h-[88px] resize-y"
          value={requirements}
          onChange={(event) => onRequirementsChange(event.target.value)}
          placeholder="例如：保留红色、适合直播、不要太夸张、偏女装通勤、普通工厂能做"
        />
      </div>
    </div>
  );
}
