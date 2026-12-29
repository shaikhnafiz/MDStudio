import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ChevronDown, FolderGit2, Layers, Plus, Search, SlidersHorizontal, Wand2 } from 'lucide-react';
import {
  DYNAMIC_GITHUB_PRESETS,
  TECH_STACK_PRESETS,
} from '../data/presets';
import { ShieldItem, ShieldStyle } from '../types/studio';
import { useGitHubRepoState } from '../utils/githubRepoStore';
import {
  buildShieldImageUrl,
  createUid,
  parseGitHubRepo,
  parseGitHubUsername,
} from '../utils/shieldUrl';
import { CustomColorPicker } from './ui/CustomColorPicker';
import { CustomSelect, SelectOption } from './ui/CustomSelect';
import { SimpleIconPicker } from './ui/SimpleIconPicker';

interface ShieldBuilderPanelProps {
  onAddShield: (item: ShieldItem) => void;
}

type BuilderTab = 'custom' | 'dynamic' | 'presets';

const STYLE_OPTIONS: SelectOption[] = [
  { value: 'for-the-badge', label: 'For The Badge' },
  { value: 'flat-square', label: 'Flat Square' },
  { value: 'flat', label: 'Flat' },
  { value: 'plastic', label: 'Plastic' },
  { value: 'social', label: 'Social' },
];

const PACKAGE_ENDPOINTS = [
  { id: 'pkg-npm-v', name: 'npm Version', endpoint: 'npm/v', logo: 'npm', color: 'cb3837' },
  { id: 'pkg-npm-dm', name: 'npm Monthly Downloads', endpoint: 'npm/dm', logo: 'npm', color: 'cb3837' },
  { id: 'pkg-npm-dt', name: 'npm Total Downloads', endpoint: 'npm/dt', logo: 'npm', color: 'cb3837' },
  { id: 'pkg-pypi-v', name: 'PyPI Version', endpoint: 'pypi/v', logo: 'pypi', color: '3775A9' },
  { id: 'pkg-docker', name: 'Docker Pulls', endpoint: 'docker/pulls', logo: 'docker', color: '2496ED' },
];

const DYNAMIC_TYPE_OPTIONS: SelectOption[] = [
  ...DYNAMIC_GITHUB_PRESETS.map((p) => ({
    value: p.id,
    label: p.name,
    group: 'GitHub',
  })),
  ...PACKAGE_ENDPOINTS.map((p) => ({
    value: p.id,
    label: p.name,
    group: 'Packages',
  })),
];

export const ShieldBuilderPanel: React.FC<ShieldBuilderPanelProps> = ({
  onAddShield,
}) => {
  const [tab, setTab] = useState<BuilderTab>('custom');

  // Custom Shield fields
  const [label, setLabel] = useState('');
  const [message, setMessage] = useState('');
  const [color, setColor] = useState('d98a0f');
  const [labelColor, setLabelColor] = useState('1c1917');
  const [logo, setLogo] = useState('');
  const [logoColor, setLogoColor] = useState('ffffff');
  const [style, setStyle] = useState<ShieldStyle>('for-the-badge');
  const [linkUrl, setLinkUrl] = useState('');
  const [showCustomAdvanced, setShowCustomAdvanced] = useState(false);
  const [formError, setFormError] = useState('');

  // Dynamic Shield fields
  const [repoInput, setRepoInput] = useState('');
  const [selectedDynamicId, setSelectedDynamicId] = useState('gh-stars');
  const [workflowFile, setWorkflowFile] = useState('ci.yml');
  const [dynamicCustomLabel, setDynamicCustomLabel] = useState('');
  const [dynamicColor, setDynamicColor] = useState('d98a0f');
  const [dynamicStyle, setDynamicStyle] = useState<ShieldStyle>('for-the-badge');
  const [dynamicLink, setDynamicLink] = useState('');
  const [showDynamicAdvanced, setShowDynamicAdvanced] = useState(false);
  const [dynamicError, setDynamicError] = useState('');
  const gh = useGitHubRepoState();
  const lastAutoTargetRef = useRef<string>('');

  // Presets tab state
  const [techSearch, setTechSearch] = useState('');
  const [presetStyle, setPresetStyle] = useState<ShieldStyle>('for-the-badge');
  const [presetCategory, setPresetCategory] = useState<string>('All');
  const [lucideTick, setLucideTick] = useState(0);

  const customPreviewItem: ShieldItem = useMemo(
    () => ({
      id: 'preview-custom',
      kind: 'static',
      title: `${label.trim() || 'Label'}: ${message.trim() || 'Message'}`,
      label: label.trim() || 'Label',
      message: message.trim() || 'Message',
      color: color.trim() || 'd98a0f',
      labelColor: labelColor.trim() || '1c1917',
      style,
      logo: logo.trim(),
      logoColor: logoColor.trim() || 'ffffff',
      linkUrl: linkUrl.trim(),
      alt: `${label.trim() || 'Shield'} ${message.trim()}`.trim(),
    }),
    [label, message, color, labelColor, style, logo, logoColor, linkUrl, lucideTick]
  );

  const customPreviewUrl = useMemo(
    () => buildShieldImageUrl(customPreviewItem),
    [customPreviewItem]
  );

  const selectedGithubPreset = DYNAMIC_GITHUB_PRESETS.find((p) => p.id === selectedDynamicId);
  const selectedPkgPreset = PACKAGE_ENDPOINTS.find((p) => p.id === selectedDynamicId);

  const connectedAutoTarget = useMemo(() => {
    if (selectedPkgPreset) return '';
    if (selectedGithubPreset?.needsUser) {
      return gh.selectedRepo?.owner.login || gh.connectedUser?.login || '';
    }
    return gh.selectedRepo?.full_name || '';
  }, [selectedPkgPreset, selectedGithubPreset, gh.selectedRepo, gh.connectedUser]);

  useEffect(() => {
    if (!connectedAutoTarget) return;
    setRepoInput((prev) => {
      if (!prev.trim() || prev.trim() === lastAutoTargetRef.current) {
        lastAutoTargetRef.current = connectedAutoTarget;
        return connectedAutoTarget;
      }
      return prev;
    });
  }, [connectedAutoTarget]);

  const dynamicTargetResolved = useMemo(() => {
    const raw = repoInput.trim() || 'vercel/next.js';
    if (selectedGithubPreset?.needsUser) return parseGitHubUsername(raw);
    if (selectedGithubPreset) return parseGitHubRepo(raw);
    return raw;
  }, [repoInput, selectedGithubPreset]);

  const dynamicPreviewItem: ShieldItem = useMemo(() => {
    if (selectedPkgPreset) {
      return {
        id: 'preview-dyn',
        kind: 'dynamic-custom',
        title: `${selectedPkgPreset.name}: ${dynamicTargetResolved}`,
        label: selectedPkgPreset.name,
        message: dynamicTargetResolved,
        color: dynamicColor || selectedPkgPreset.color,
        style: dynamicStyle,
        logo: selectedPkgPreset.logo,
        logoColor: 'white',
        dynamicEndpoint: selectedPkgPreset.endpoint,
        dynamicTarget: dynamicTargetResolved,
        customLabel: dynamicCustomLabel.trim() || undefined,
        linkUrl: dynamicLink.trim() || undefined,
        alt: `${selectedPkgPreset.name} ${dynamicTargetResolved}`,
      };
    }

    const preset = selectedGithubPreset || DYNAMIC_GITHUB_PRESETS[0];
    const directUrl = preset.directUrlTemplate
      ? preset.directUrlTemplate(
          dynamicTargetResolved,
          dynamicColor || preset.defaultColor,
          dynamicStyle
        )
      : undefined;

    const autoLink = preset.needsUser
      ? `https://github.com/${dynamicTargetResolved}`
      : `https://github.com/${dynamicTargetResolved}${preset.defaultLinkSuffix || ''}`;

    return {
      id: 'preview-dyn',
      kind: 'dynamic-github',
      title: `${preset.name} (${dynamicTargetResolved})`,
      label: preset.name,
      message: dynamicTargetResolved,
      color: dynamicColor || preset.defaultColor,
      style: dynamicStyle,
      logo: preset.defaultLogo,
      logoColor: 'white',
      dynamicEndpoint: preset.endpoint,
      dynamicTarget: dynamicTargetResolved,
      dynamicExtra: preset.needsWorkflow
        ? workflowFile.trim() || 'ci.yml'
        : preset.defaultExtra,
      customLabel: dynamicCustomLabel.trim() || undefined,
      directImageUrl: directUrl,
      linkUrl: dynamicLink.trim() || autoLink,
      alt: preset.name,
    };
  }, [
    selectedGithubPreset,
    selectedPkgPreset,
    dynamicTargetResolved,
    dynamicColor,
    dynamicStyle,
    workflowFile,
    dynamicCustomLabel,
    dynamicLink,
  ]);

  const dynamicPreviewUrl = useMemo(
    () => buildShieldImageUrl(dynamicPreviewItem),
    [dynamicPreviewItem]
  );

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() && !message.trim()) {
      setFormError('Enter at least a Label or Message.');
      return;
    }
    setFormError('');
    onAddShield({
      ...customPreviewItem,
      id: createUid('sh'),
      label: label.trim(),
      message: message.trim() || label.trim(),
      title: label.trim()
        ? `${label.trim()}: ${message.trim() || ''}`.trim()
        : message.trim(),
    });
    setLabel('');
    setMessage('');
    setLinkUrl('');
  };

  const handleAddDynamic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoInput.trim()) {
      setDynamicError(
        selectedGithubPreset?.needsUser
          ? 'Enter a GitHub username.'
          : selectedPkgPreset
            ? 'Enter a package name.'
            : 'Enter owner/repo or a GitHub URL.'
      );
      return;
    }
    setDynamicError('');
    onAddShield({
      ...dynamicPreviewItem,
      id: createUid('sh'),
    });
  };

  const presetCategories = [
    'All',
    'Frontend',
    'Backend',
    'Language',
    'Database',
    'DevOps & Cloud',
    'Status & Social',
  ];

  const filteredTech = TECH_STACK_PRESETS.filter((t) => {
    const matchesCat = presetCategory === 'All' || t.category === presetCategory;
    const q = techSearch.trim().toLowerCase();
    const matchesQ =
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.logo.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  const inputCls =
    'squircle-sm w-full border border-[#DDD4C0] bg-[#FCF9F0] px-3 py-2 text-base text-[#1C1917] placeholder:text-[#A8A29E] transition focus:border-[#D98A0F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F6A612]/25';

  return (
    <div className="squircle border border-[#E6DEC8] bg-white p-4 shadow-xs">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <h2 className="font-editorial text-xl font-bold text-[#1C1917]">
          Shield Builder
        </h2>
      </div>

      {/* Main Tactile 3D Mode Switch Tabs */}
      <div className="squircle mb-4 grid grid-cols-3 gap-1.5 border border-[#DDD4C0] bg-[#EDE5D2] p-1.5 shadow-inner">
        <button
          type="button"
          onClick={() => setTab('custom')}
          className={`squircle-sm flex items-center justify-center gap-1.5 px-2.5 py-2 text-sm font-bold transition ${
            tab === 'custom'
              ? 'border border-[#CFC4AA] border-b-[4px] bg-gradient-to-b from-white to-[#F7F3E8] text-[#1C1917] shadow-[0_1px_0_rgba(255,255,255,0.9)_inset]'
              : 'text-[#57534E] hover:bg-[#F7F2E4]/60 hover:text-[#1C1917]'
          }`}
        >
          <Wand2 className="h-3.5 w-3.5 text-[#B4690E]" />
          Custom
        </button>
        <button
          type="button"
          onClick={() => setTab('dynamic')}
          className={`squircle-sm flex items-center justify-center gap-1.5 px-2.5 py-2 text-sm font-bold transition ${
            tab === 'dynamic'
              ? 'border border-[#CFC4AA] border-b-[4px] bg-gradient-to-b from-white to-[#F7F3E8] text-[#1C1917] shadow-[0_1px_0_rgba(255,255,255,0.9)_inset]'
              : 'text-[#57534E] hover:bg-[#F7F2E4]/60 hover:text-[#1C1917]'
          }`}
        >
          <Activity className="h-3.5 w-3.5 text-[#B4690E]" />
          Dynamic
        </button>
        <button
          type="button"
          onClick={() => setTab('presets')}
          className={`squircle-sm flex items-center justify-center gap-1.5 px-2.5 py-2 text-sm font-bold transition ${
            tab === 'presets'
              ? 'border border-[#CFC4AA] border-b-[4px] bg-gradient-to-b from-white to-[#F7F3E8] text-[#1C1917] shadow-[0_1px_0_rgba(255,255,255,0.9)_inset]'
              : 'text-[#57534E] hover:bg-[#F7F2E4]/60 hover:text-[#1C1917]'
          }`}
        >
          <Layers className="h-3.5 w-3.5 text-[#B4690E]" />
          Presets
        </button>
      </div>

      {/* TAB 1: CUSTOM SHIELD */}
      {tab === 'custom' && (
        <form onSubmit={handleAddCustom} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                Label
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Build"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                Message
              </label>
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="e.g. Passing"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                Color
              </label>
              <CustomColorPicker value={color} onChange={setColor} />
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                Style
              </label>
              <CustomSelect
                value={style}
                options={STYLE_OPTIONS}
                onChange={(v) => setStyle(v as ShieldStyle)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-[#44403C]">
              Icon
            </label>
            <SimpleIconPicker
              value={logo}
              onChange={setLogo}
              onLucideLoaded={() => setLucideTick((t) => t + 1)}
            />
          </div>

          {/* Collapsible Advanced Options */}
          <div>
            <button
              type="button"
              onClick={() => setShowCustomAdvanced((s) => !s)}
              className="squircle-sm flex w-full items-center justify-between px-2 py-1.5 text-sm font-semibold text-[#78716C] transition hover:bg-[#FAF5E8] hover:text-[#1C1917]"
            >
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#B4690E]" />
                Customize BG, Icon Color & Link
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  showCustomAdvanced ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showCustomAdvanced && (
              <div className="mt-2.5 space-y-2.5 border-t border-[#EFE8D5] pt-2.5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                      Label BG Color
                    </label>
                    <CustomColorPicker value={labelColor} onChange={setLabelColor} />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                      Icon Color
                    </label>
                    <CustomColorPicker value={logoColor} onChange={setLogoColor} />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                    Link URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://example.com"
                    className={inputCls}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Clean Borderless Centered Preview + Matching Gold 3D Button */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-center py-2">
              <img src={customPreviewUrl} alt="Shield preview" className="max-h-9" />
            </div>

            {formError && (
              <p className="text-center text-sm font-medium text-[#DC2626]">{formError}</p>
            )}

            <button
              type="submit"
              className="squircle flex w-full items-center justify-center gap-2 border border-[#7A5006] border-b-[4px] bg-gradient-to-b from-[#F6A612] to-[#A86F0B] px-4 py-2.5 text-base font-bold text-white shadow-[0_1px_0_rgba(255,255,255,0.4)_inset] transition hover:from-[#EB9C0B] hover:to-[#90620A] active:translate-y-[2px] active:border-b-[2px]"
            >
              <Plus className="h-4 w-4" />
              Add Shield
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: DYNAMIC GITHUB / PACKAGE SHIELD */}
      {tab === 'dynamic' && (
        <form onSubmit={handleAddDynamic} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-sm font-semibold text-[#44403C]">
              {selectedGithubPreset?.needsUser
                ? 'GitHub Username'
                : selectedPkgPreset
                  ? 'Package Name'
                  : 'GitHub Repo (owner/repo or URL)'}
            </label>
            <input
              type="text"
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder={
                selectedGithubPreset?.needsUser
                  ? 'e.g. octocat'
                  : selectedPkgPreset
                    ? 'e.g. react'
                    : 'e.g. vercel/next.js'
              }
              className={inputCls}
            />
            {connectedAutoTarget && (
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-[#65A30D]">
                  <FolderGit2 className="h-3.5 w-3.5" />
                  {repoInput.trim() === connectedAutoTarget
                    ? `Auto-synced: ${connectedAutoTarget}`
                    : `Connected: ${connectedAutoTarget}`}
                </span>
                {repoInput.trim() !== connectedAutoTarget && (
                  <button
                    type="button"
                    onClick={() => {
                      lastAutoTargetRef.current = connectedAutoTarget;
                      setRepoInput(connectedAutoTarget);
                    }}
                    className="font-semibold text-[#B4690E] underline hover:text-[#90620A]"
                  >
                    Use connected
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                Shield Type
              </label>
              <CustomSelect
                value={selectedDynamicId}
                options={DYNAMIC_TYPE_OPTIONS}
                onChange={(id) => {
                  setSelectedDynamicId(id);
                  const gp = DYNAMIC_GITHUB_PRESETS.find((x) => x.id === id);
                  const pp = PACKAGE_ENDPOINTS.find((x) => x.id === id);
                  if (gp) setDynamicColor(gp.defaultColor);
                  if (pp) setDynamicColor(pp.color);
                }}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                Style
              </label>
              <CustomSelect
                value={dynamicStyle}
                options={STYLE_OPTIONS}
                onChange={(v) => setDynamicStyle(v as ShieldStyle)}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-[#44403C]">
              Color
            </label>
            <CustomColorPicker value={dynamicColor} onChange={setDynamicColor} />
          </div>

          {selectedGithubPreset?.needsWorkflow && (
            <div>
              <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                Workflow Filename
              </label>
              <input
                type="text"
                value={workflowFile}
                onChange={(e) => setWorkflowFile(e.target.value)}
                placeholder="ci.yml"
                className={inputCls}
              />
            </div>
          )}

          {/* Collapsible Optional Fields */}
          <div>
            <button
              type="button"
              onClick={() => setShowDynamicAdvanced((s) => !s)}
              className="squircle-sm flex w-full items-center justify-between px-2 py-1.5 text-sm font-semibold text-[#78716C] transition hover:bg-[#FAF5E8] hover:text-[#1C1917]"
            >
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#B4690E]" />
                Optional (Custom Label & Link)
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  showDynamicAdvanced ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showDynamicAdvanced && (
              <div className="mt-2.5 space-y-2.5 border-t border-[#EFE8D5] pt-2.5">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                    Custom Label
                  </label>
                  <input
                    type="text"
                    value={dynamicCustomLabel}
                    onChange={(e) => setDynamicCustomLabel(e.target.value)}
                    placeholder="Leave blank for default"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-[#44403C]">
                    Link URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={dynamicLink}
                    onChange={(e) => setDynamicLink(e.target.value)}
                    placeholder="Auto-links to GitHub if empty"
                    className={inputCls}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-center py-2">
              <img src={dynamicPreviewUrl} alt="Dynamic preview" className="max-h-9" />
            </div>

            {dynamicError && (
              <p className="text-center text-sm font-medium text-[#DC2626]">{dynamicError}</p>
            )}

            <button
              type="submit"
              className="squircle flex w-full items-center justify-center gap-2 border border-[#7A5006] border-b-[4px] bg-gradient-to-b from-[#F6A612] to-[#A86F0B] px-4 py-2.5 text-base font-bold text-white shadow-[0_1px_0_rgba(255,255,255,0.4)_inset] transition hover:from-[#EB9C0B] hover:to-[#90620A] active:translate-y-[2px] active:border-b-[2px]"
            >
              <Plus className="h-4 w-4" />
              Add Shield
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: TECH STACK PRESETS (Clean flat filter pills + Bento badges) */}
      {tab === 'presets' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
            <div className="relative sm:col-span-3">
              <Search className="absolute left-3 top-3 h-4 w-4 text-[#78716C]" />
              <input
                type="text"
                value={techSearch}
                onChange={(e) => setTechSearch(e.target.value)}
                placeholder="Search React, Python..."
                className={`${inputCls} pl-9`}
              />
            </div>
            <div className="sm:col-span-2">
              <CustomSelect
                value={presetStyle}
                options={STYLE_OPTIONS}
                onChange={(v) => setPresetStyle(v as ShieldStyle)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {presetCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPresetCategory(cat)}
                className={`squircle-sm px-2.5 py-1 text-xs font-semibold transition ${
                  presetCategory === cat
                    ? 'bg-[#FEF3C7] text-[#90620A] ring-1 ring-[#D98A0F]/40'
                    : 'bg-[#F5EFE0] text-[#57534E] hover:bg-[#EDE4CE] hover:text-[#1C1917]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex max-h-[380px] flex-wrap content-start items-center gap-2 overflow-y-auto pt-1 pr-1">
            {filteredTech.map((tech) => {
              const item: ShieldItem = {
                id: createUid('sh'),
                kind: 'static',
                title: tech.name,
                label: tech.label,
                message: tech.message,
                color: tech.color,
                labelColor: tech.labelColor,
                style: presetStyle,
                logo: tech.logo,
                logoColor: tech.logoColor || 'white',
                linkUrl: tech.linkUrl,
                alt: tech.name,
              };
              const url = buildShieldImageUrl(item);
              return (
                <button
                  key={tech.name}
                  type="button"
                  onClick={() => onAddShield(item)}
                  className="inline-flex cursor-pointer items-center transition hover:scale-105 active:scale-95"
                >
                  <img
                    src={url}
                    alt={tech.name}
                    className="max-h-7 select-none"
                    loading="lazy"
                    draggable={false}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
