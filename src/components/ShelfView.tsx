import { useRef, useState } from "react";
import {
  File,
  FileImage,
  FileText,
  FolderOpen,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { isTauri } from "../lib/tauri";
import type { ShelfItem } from "../types";

interface ShelfViewProps {
  items: ShelfItem[];
  isDraggingOver: boolean;
  onAddFiles: (files: FileList | File[]) => void;
  onOpenItem: (item: ShelfItem, reveal?: boolean) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
}

function getFileIcon(ext: string) {
  if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext)) {
    return <FileImage className="h-4 w-4 text-sky-400 shrink-0" />;
  }
  if (["pdf", "doc", "docx", "txt", "md"].includes(ext)) {
    return <FileText className="h-4 w-4 text-amber-300 shrink-0" />;
  }
  return <File className="h-4 w-4 text-white/70 shrink-0" />;
}

export function ShelfView({
  items,
  isDraggingOver,
  onAddFiles,
  onOpenItem,
  onRemoveItem,
  onClearAll,
}: ShelfViewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<number | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2600);
  };

  const handleOpen = (item: ShelfItem, reveal = false) => {
    if (item.isMock || !isTauri()) {
      showNotice(
        reveal
          ? `Reveal "${item.name}" works inside the Windows desktop app`
          : `Demo chip "${item.name}" — real files open via Windows Explorer in Tauri`
      );
      return;
    }
    onOpenItem(item, reveal);
  };

  return (
    <div
      className="flex h-full flex-col px-4 pb-3 pt-1"
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer.files?.length) {
          onAddFiles(e.dataTransfer.files);
        }
      }}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) onAddFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed transition ${
            isDraggingOver
              ? "border-sky-400/70 bg-sky-400/10"
              : "border-white/[0.14] bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
          }`}
        >
          <Upload className="h-5 w-5 text-white/55" />
          <div className="text-center">
            <p className="text-[12px] font-medium text-white/85">
              Drop files onto the Island
            </p>
            <p className="text-[10.5px] text-white/45">
              Click to browse or drag files here to park them
            </p>
          </div>
        </button>
      ) : (
        <div className="flex flex-1 flex-col gap-2 min-h-0">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[10.5px] font-medium text-white/50">
              {notice ?? `${items.length} file${items.length === 1 ? "" : "s"} parked`}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-white/75 hover:bg-white/[0.16] hover:text-white"
              >
                + Add
              </button>
              <button
                type="button"
                onClick={onClearAll}
                className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-white/60 hover:bg-rose-500/20 hover:text-rose-300"
              >
                <Trash2 className="h-2.5 w-2.5" />
                Clear
              </button>
            </div>
          </div>

          <div className="island-scroll flex flex-wrap gap-1.5 overflow-y-auto pr-1">
            {items.map((item) => (
              <div
                key={item.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", item.path);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                className="group flex max-w-[175px] items-center gap-1.5 rounded-xl bg-white/[0.08] pl-2.5 pr-1.5 py-1.5 ring-1 ring-white/[0.06] transition hover:bg-white/[0.14]"
              >
                <button
                  type="button"
                  onClick={() => handleOpen(item, false)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  title={item.path}
                >
                  {getFileIcon(item.ext)}
                  <span className="truncate text-[11px] font-medium text-white/90">
                    {item.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpen(item, true)}
                  className="hidden h-5 w-5 items-center justify-center rounded-md text-white/45 hover:bg-white/10 hover:text-white group-hover:flex"
                  title="Reveal in Explorer"
                >
                  <FolderOpen className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.id)}
                  className="flex h-5 w-5 items-center justify-center rounded-md text-white/40 hover:bg-white/10 hover:text-rose-300"
                  aria-label={`Remove ${item.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
