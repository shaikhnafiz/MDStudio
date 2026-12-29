import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  FolderPlus,
  Globe,
  Image as ImageIcon,
  Lock,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  GitHubRepoImage,
  resolveRepoImagePreview,
  uploadImageToRepo,
  useGitHubRepoState,
} from '../utils/githubRepoStore';
import { getLocalPreview } from '../utils/localPreviewStore';

interface RepoImagePickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (repoRelativePath: string) => void;
  filterAnimatedOnly?: boolean;
}

const RepoThumbnail: React.FC<{ image: GitHubRepoImage }> = ({ image }) => {
  const relPath = `./${image.path}`;
  const [src, setSrc] = useState<string>(() => getLocalPreview(relPath) || '');

  useEffect(() => {
    let cancelled = false;
    const cached = getLocalPreview(relPath);
    if (cached) {
      setSrc(cached);
      return;
    }
    resolveRepoImagePreview(relPath).then((resolved) => {
      if (!cancelled && resolved) {
        setSrc(resolved);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [relPath]);

  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#FAFAFA] text-[#A1A1AA]">
        <ImageIcon className="h-6 w-6 animate-pulse" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={image.name}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="max-h-full max-w-full object-contain"
    />
  );
};

export const RepoImagePickerModal: React.FC<RepoImagePickerModalProps> = ({
  open,
  onClose,
  onSelect,
  filterAnimatedOnly = false,
}) => {
  const gh = useGitHubRepoState();
  const [query, setQuery] = useState('');
  const [activeFolder, setActiveFolder] = useState<string>('all');
  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [uploadFolder, setUploadFolder] = useState('assets');
  const [uploadCommitMsg, setUploadCommitMsg] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (gh.repoFolders.length > 0 && !gh.repoFolders.includes(uploadFolder)) {
      setUploadFolder(gh.repoFolders.includes('assets') ? 'assets' : gh.repoFolders[0]);
    }
  }, [open, gh.repoFolders, uploadFolder]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const baseImages = useMemo(() => {
    if (!filterAnimatedOnly) return gh.repoImages;
    return gh.repoImages.filter((img) => /\.(gif|webp|apng)$/i.test(img.name));
  }, [gh.repoImages, filterAnimatedOnly]);

  const folders = useMemo(() => {
    const set = new Set<string>();
    baseImages.forEach((img) => set.add(img.folder));
    return ['all', ...Array.from(set).sort()];
  }, [baseImages]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return baseImages.filter((img) => {
      if (activeFolder !== 'all' && img.folder !== activeFolder) return false;
      if (!q) return true;
      return (
        img.path.toLowerCase().includes(q) || img.name.toLowerCase().includes(q)
      );
    });
  }, [baseImages, activeFolder, query]);

  const handleUploadFile = async (file: File) => {
    setUploadError(null);
    const res = await uploadImageToRepo(file, uploadFolder, uploadCommitMsg);
    if (res.ok && res.relPath) {
      setUploadCommitMsg('');
      setUploadPanelOpen(false);
      onSelect(res.relPath);
      onClose();
    } else {
      setUploadError(res.error || 'Could not upload image.');
    }
  };

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="squircle flex max-h-[86vh] w-full max-w-3xl flex-col border border-[#E4E4E7] bg-white p-5 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.18)]"
      >
        {/* Header */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#F4F4F5] pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-editorial text-lg font-bold text-[#111827]">
                Repo Images
              </h2>
              {gh.selectedRepo && (
                <span className="squircle-sm inline-flex items-center gap-1 border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-0.5 text-xs font-medium text-[#52525B]">
                  {gh.selectedRepo.private ? (
                    <Lock className="h-3 w-3 text-[#D97706]" />
                  ) : (
                    <Globe className="h-3 w-3 text-[#16A34A]" />
                  )}
                  {gh.selectedRepo.full_name} ({gh.selectedBranch})
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Select an existing image or upload directly into any folder in your repository.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {gh.selectedRepo && (
              <button
                type="button"
                onClick={() => setUploadPanelOpen((v) => !v)}
                className="squircle-sm inline-flex items-center gap-1.5 bg-[#D97706] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#B45309]"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploadPanelOpen ? 'Close Upload' : 'Upload to Repo'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="squircle-sm p-1.5 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Upload New Image into Selected Folder */}
        {uploadPanelOpen && gh.selectedRepo && (
          <div className="squircle mb-3 space-y-3 border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B]">
                <FolderPlus className="h-4 w-4 text-[#D97706]" />
                Upload &amp; Commit Image to {gh.selectedRepo.full_name}
              </span>
              <span className="text-[11px] font-medium text-[#71717A]">
                Branch: {gh.selectedBranch}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3F3F46]">
                  Destination Folder (pick or type custom)
                </label>
                <input
                  type="text"
                  value={uploadFolder}
                  onChange={(e) => setUploadFolder(e.target.value)}
                  placeholder="e.g. assets or docs/images (empty for root)"
                  className="squircle-sm w-full border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs text-[#18181B] focus:border-[#D97706] focus:outline-none"
                />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {[...gh.repoFolders.slice(0, 6), 'root'].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setUploadFolder(f === 'root' ? '' : f)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                        (f === 'root' && uploadFolder.trim() === '') ||
                        uploadFolder.trim() === f
                          ? 'bg-[#18181B] text-white'
                          : 'bg-white text-[#52525B] ring-1 ring-[#E4E4E7] hover:bg-[#F4F4F5]'
                      }`}
                    >
                      {f === 'root' ? '/ (root)' : f}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3F3F46]">
                  Commit Message (optional)
                </label>
                <input
                  type="text"
                  value={uploadCommitMsg}
                  onChange={(e) => setUploadCommitMsg(e.target.value)}
                  placeholder={`Add ${uploadFolder ? `${uploadFolder}/` : ''}image via MDStudio`}
                  className="squircle-sm w-full border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs text-[#18181B] focus:border-[#D97706] focus:outline-none"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUploadFile(file);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={gh.uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="squircle-sm mt-2 inline-flex w-full items-center justify-center gap-1.5 bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#27272A] disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {gh.uploadingImage ? 'Uploading & Committing...' : 'Choose Image & Upload to Repo'}
                </button>
              </div>
            </div>

            {uploadError && (
              <p className="text-xs font-semibold text-[#DC2626]">{uploadError}</p>
            )}
          </div>
        )}

        {/* Search & Folder Chips */}
        <div className="mb-3 space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search filename or folder (e.g. assets, logo, demo)..."
              autoFocus
              className="squircle-sm w-full border border-[#E4E4E7] bg-[#FAFAFA] py-2 pl-9 pr-3 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D97706] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706]/15"
            />
          </div>

          {folders.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {folders.map((folder) => (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setActiveFolder(folder)}
                  className={`squircle-sm inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium transition ${
                    activeFolder === folder
                      ? 'bg-[#18181B] text-white'
                      : 'border border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5]'
                  }`}
                >
                  <FolderOpen className="h-3 w-3" />
                  {folder === 'all' ? `All (${baseImages.length})` : folder}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Image Grid */}
        <div className="flex-1 overflow-y-auto pr-1">
          {!gh.selectedRepo ? (
            <div className="squircle border border-dashed border-[#D4D4D8] bg-[#FAFAFA] p-10 text-center">
              <p className="text-sm font-semibold text-[#18181B]">
                No GitHub repository selected yet.
              </p>
              <p className="mt-1 text-xs text-[#71717A]">
                Select your Public or Private repo from the header bar first.
              </p>
            </div>
          ) : gh.loadingTree ? (
            <div className="py-12 text-center text-sm font-medium text-[#71717A]">
              Scanning repository folders for images...
            </div>
          ) : filtered.length === 0 ? (
            <div className="squircle border border-dashed border-[#D4D4D8] bg-[#FAFAFA] p-10 text-center">
              <p className="text-sm font-semibold text-[#18181B]">
                No matching images found in {gh.selectedRepo.full_name}
              </p>
              <p className="mt-1 text-xs text-[#71717A]">
                Click Upload to Repo above to add an image directly to your repository.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {filtered.map((img) => {
                const relPath = `./${img.path}`;
                return (
                  <button
                    key={img.path}
                    type="button"
                    onClick={async () => {
                      await resolveRepoImagePreview(relPath);
                      onSelect(relPath);
                      onClose();
                    }}
                    className="squircle group flex flex-col overflow-hidden border border-[#E4E4E7] bg-white p-2 text-left transition hover:border-[#D97706] hover:shadow-sm"
                  >
                    <div className="flex h-32 w-full items-center justify-center overflow-hidden rounded-lg bg-[#FAFAFA] p-1">
                      <RepoThumbnail image={img} />
                    </div>
                    <div className="mt-2 min-w-0 px-1">
                      <p className="truncate text-xs font-semibold text-[#18181B] group-hover:text-[#D97706]">
                        {img.name}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#71717A]">
                        {relPath}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
