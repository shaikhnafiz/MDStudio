import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
      <div className="flex h-full w-full items-center justify-center bg-[#F2FBF6] text-[#84A393]">
        <ImageIcon className="h-7 w-7 animate-pulse" />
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

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#064E3B]/25 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="squircle flex max-h-[88vh] w-full max-w-4xl flex-col border border-[#CFE4D8] bg-white p-6 shadow-[0_24px_60px_-12px_rgba(6,78,59,0.24)]"
      >
        {/* Header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E6F4EC] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-editorial text-xl font-bold text-[#0F1F18]">
                Repository Image Library
              </h2>
              {gh.selectedRepo && (
                <span className="squircle-sm inline-flex items-center gap-1.5 border border-[#CFE4D8] bg-[#F2FBF6] px-3 py-1 text-xs font-semibold text-[#065F46]">
                  {gh.selectedRepo.private ? (
                    <Lock className="h-3.5 w-3.5 text-[#059669]" />
                  ) : (
                    <Globe className="h-3.5 w-3.5 text-[#65A30D]" />
                  )}
                  {gh.selectedRepo.full_name} ({gh.selectedBranch})
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-[#527362]">
              Pick an existing image from any folder, or upload a new image straight into your repository.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {gh.selectedRepo && (
              <button
                type="button"
                onClick={() => setUploadPanelOpen((v) => !v)}
                className="squircle-sm inline-flex items-center gap-2 border border-[#059669] bg-[#ECFDF5] px-4 py-2 text-sm font-semibold text-[#065F46] shadow-xs transition hover:bg-[#DCFCE7]"
              >
                <Upload className="h-4 w-4 text-[#059669]" />
                {uploadPanelOpen ? 'Close Upload' : 'Upload to Repo'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="squircle-sm p-2 text-[#527362] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Upload New Image into Selected / New Folder */}
        {uploadPanelOpen && gh.selectedRepo && (
          <div className="squircle mb-4 space-y-3 border border-[#A7F3D0] bg-[#F2FBF6] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[#064E3B]">
                <FolderPlus className="h-4 w-4 text-[#059669]" />
                Upload &amp; Commit Image to {gh.selectedRepo.full_name}
              </span>
              <span className="rounded-md bg-white px-2.5 py-0.5 font-code text-xs font-semibold text-[#3F5B4D] ring-1 ring-[#D5E9DD]">
                Branch: {gh.selectedBranch}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#0F1F18]">
                  Destination Folder (pick or type new folder)
                </label>
                <input
                  type="text"
                  value={uploadFolder}
                  onChange={(e) => setUploadFolder(e.target.value)}
                  placeholder="e.g. assets or docs/screenshots (empty for root)"
                  className="squircle-sm w-full border border-[#CFE4D8] bg-white px-3.5 py-2 text-sm text-[#0F1F18] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[...gh.repoFolders.slice(0, 6), 'root'].map((f) => {
                    const isSelected =
                      (f === 'root' && uploadFolder.trim() === '') ||
                      uploadFolder.trim() === f;
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setUploadFolder(f === 'root' ? '' : f)}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                          isSelected
                            ? 'bg-[#DCFCE7] font-bold text-[#064E3B] ring-1 ring-[#059669]'
                            : 'bg-white text-[#3F5B4D] ring-1 ring-[#CFE4D8] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
                        }`}
                      >
                        {f === 'root' ? '/ (root)' : f}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#0F1F18]">
                  Commit Message (optional)
                </label>
                <input
                  type="text"
                  value={uploadCommitMsg}
                  onChange={(e) => setUploadCommitMsg(e.target.value)}
                  placeholder={`Add ${uploadFolder ? `${uploadFolder}/` : ''}image via MDStudio`}
                  className="squircle-sm w-full border border-[#CFE4D8] bg-white px-3.5 py-2 text-sm text-[#0F1F18] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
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
                  className="squircle-sm mt-2.5 inline-flex w-full items-center justify-center gap-2 border border-[#65A30D] bg-[#ECFCCB] px-4 py-2.5 text-sm font-semibold text-[#365314] shadow-xs transition hover:bg-[#D9F99D] disabled:opacity-60"
                >
                  <Upload className="h-4 w-4 text-[#4D7C0F]" />
                  {gh.uploadingImage ? 'Uploading & Committing...' : 'Choose Image & Commit to Repo'}
                </button>
              </div>
            </div>

            {uploadError && (
              <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-sm font-semibold text-[#DC2626]">
                {uploadError}
              </p>
            )}
          </div>
        )}

        {/* Search & Folder Chips */}
        <div className="mb-4 space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#648071]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search filename or folder (e.g. assets, logo, demo)..."
              autoFocus
              className="squircle-sm w-full border border-[#CFE4D8] bg-[#F8FCFA] py-2.5 pl-10 pr-3.5 text-sm text-[#0F1F18] placeholder:text-[#84A393] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
            />
          </div>

          {folders.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {folders.map((folder) => (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setActiveFolder(folder)}
                  className={`squircle-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition ${
                    activeFolder === folder
                      ? 'border border-[#059669] bg-[#DCFCE7] font-bold text-[#064E3B]'
                      : 'border border-[#CFE4D8] bg-white text-[#3F5B4D] hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
                  }`}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  {folder === 'all' ? `All (${baseImages.length})` : folder}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Image Grid */}
        <div className="flex-1 overflow-y-auto pr-1">
          {!gh.selectedRepo ? (
            <div className="squircle border border-dashed border-[#B7DEC9] bg-[#F8FCFA] p-12 text-center">
              <p className="text-base font-semibold text-[#0F1F18]">
                No GitHub repository selected yet.
              </p>
              <p className="mt-1 text-sm text-[#527362]">
                Select your Public or Private repo from the header bar first.
              </p>
            </div>
          ) : gh.loadingTree ? (
            <div className="py-14 text-center text-sm font-medium text-[#527362]">
              Scanning repository folders for images...
            </div>
          ) : filtered.length === 0 ? (
            <div className="squircle border border-dashed border-[#B7DEC9] bg-[#F8FCFA] p-12 text-center">
              <p className="text-base font-semibold text-[#0F1F18]">
                No matching images found in {gh.selectedRepo.full_name}
              </p>
              <p className="mt-1 text-sm text-[#527362]">
                Click <strong>Upload to Repo</strong> above to add an image directly into any folder.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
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
                    className="squircle group flex flex-col overflow-hidden border border-[#D5E9DD] bg-white p-2.5 text-left transition hover:border-[#10B981] hover:bg-[#F8FCFA] hover:shadow-md"
                  >
                    <div className="flex h-36 w-full items-center justify-center overflow-hidden rounded-lg bg-[#F2FBF6] p-1.5">
                      <RepoThumbnail image={img} />
                    </div>
                    <div className="mt-2.5 min-w-0 px-1">
                      <p className="truncate text-sm font-semibold text-[#0F1F18] group-hover:text-[#059669]">
                        {img.name}
                      </p>
                      <p className="truncate font-mono text-xs text-[#527362]">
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
    </div>,
    document.body
  );
};
