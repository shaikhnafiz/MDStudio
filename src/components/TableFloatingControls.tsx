import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Editor } from '@tiptap/react';
import { Minus, Plus, Trash2 } from 'lucide-react';

interface TableFloatingControlsProps {
  editor: Editor;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

interface TableGeometry {
  tableEl: HTMLTableElement;
  containerWidth: number;
  left: number;
  top: number;
  width: number;
  height: number;
  rows: {
    top: number;
    bottom: number;
    height: number;
    cells: {
      el: HTMLTableCellElement;
      left: number;
      right: number;
      width: number;
    }[];
  }[];
  colBounds: number[]; // length = numCols + 1 (relative to container)
  rowBounds: number[]; // length = numRows + 1 (relative to container)
  activeRowIdx: number;
  activeColIdx: number;
}

export const TableFloatingControls: React.FC<TableFloatingControlsProps> = ({
  editor,
  containerRef,
}) => {
  const [geom, setGeom] = useState<TableGeometry | null>(null);
  const [hoverColBoundary, setHoverColBoundary] = useState<number | null>(null);
  const [hoverRowBoundary, setHoverRowBoundary] = useState<number | null>(null);

  const hoveredTableRef = useRef<HTMLTableElement | null>(null);
  const hoveredRowIdxRef = useRef<number>(0);
  const hoveredColIdxRef = useRef<number>(0);
  const isInsideControlsRef = useRef<boolean>(false);
  const hideTimerRef = useRef<number | null>(null);

  const measureTable = useCallback(
    (
      tableEl: HTMLTableElement,
      rowIdx: number,
      colIdx: number
    ): TableGeometry | null => {
      const container = containerRef.current;
      if (!container || !tableEl.isConnected) return null;

      const cRect = container.getBoundingClientRect();
      const tRect = tableEl.getBoundingClientRect();
      const trNodes = Array.from(tableEl.querySelectorAll('tr'));
      if (trNodes.length === 0) return null;

      const rows = trNodes.map((tr) => {
        const rRect = tr.getBoundingClientRect();
        const cellNodes = Array.from(tr.children).filter(
          (el): el is HTMLTableCellElement =>
            el.tagName === 'TD' || el.tagName === 'TH'
        );
        return {
          top: rRect.top - cRect.top,
          bottom: rRect.bottom - cRect.top,
          height: rRect.height,
          cells: cellNodes.map((cell) => {
            const cellRect = cell.getBoundingClientRect();
            return {
              el: cell,
              left: cellRect.left - cRect.left,
              right: cellRect.right - cRect.left,
              width: cellRect.width,
            };
          }),
        };
      });

      const firstRowCells = rows[0]?.cells || [];
      if (firstRowCells.length === 0) return null;

      const colBounds: number[] = [firstRowCells[0].left];
      firstRowCells.forEach((c) => colBounds.push(c.right));

      const rowBounds: number[] = [rows[0].top];
      rows.forEach((r) => rowBounds.push(r.bottom));

      const safeRow = Math.max(0, Math.min(rows.length - 1, rowIdx));
      const safeCol = Math.max(
        0,
        Math.min((rows[safeRow]?.cells.length || 1) - 1, colIdx)
      );

      return {
        tableEl,
        containerWidth: cRect.width,
        left: tRect.left - cRect.left,
        top: tRect.top - cRect.top,
        width: tRect.width,
        height: tRect.height,
        rows,
        colBounds,
        rowBounds,
        activeRowIdx: safeRow,
        activeColIdx: safeCol,
      };
    },
    [containerRef]
  );

  const getSelectionTableInfo = useCallback((): {
    tableEl: HTMLTableElement;
    rowIdx: number;
    colIdx: number;
  } | null => {
    if (!editor.isActive('table')) return null;
    try {
      const { from } = editor.state.selection;
      const domAt = editor.view.domAtPos(from);
      const baseEl =
        domAt.node instanceof HTMLElement
          ? domAt.node
          : domAt.node.parentElement;
      const cellEl = baseEl?.closest('td, th') as HTMLTableCellElement | null;
      const tableEl = cellEl?.closest('table') as HTMLTableElement | null;
      if (!tableEl || !cellEl) return null;

      const trEl = cellEl.closest('tr');
      const trs = Array.from(tableEl.querySelectorAll('tr'));
      const rowIdx = trEl ? Math.max(0, trs.indexOf(trEl)) : 0;
      const cells = trEl
        ? Array.from(trEl.children).filter(
            (el) => el.tagName === 'TD' || el.tagName === 'TH'
          )
        : [];
      const colIdx = Math.max(0, cells.indexOf(cellEl));
      return { tableEl, rowIdx, colIdx };
    } catch {
      return null;
    }
  }, [editor]);

  const syncGeometry = useCallback(() => {
    if (hoveredTableRef.current && hoveredTableRef.current.isConnected) {
      setGeom(
        measureTable(
          hoveredTableRef.current,
          hoveredRowIdxRef.current,
          hoveredColIdxRef.current
        )
      );
      return;
    }
    const selInfo = getSelectionTableInfo();
    if (selInfo) {
      hoveredTableRef.current = selInfo.tableEl;
      hoveredRowIdxRef.current = selInfo.rowIdx;
      hoveredColIdxRef.current = selInfo.colIdx;
      setGeom(measureTable(selInfo.tableEl, selInfo.rowIdx, selInfo.colIdx));
      return;
    }
    setGeom(null);
  }, [getSelectionTableInfo, measureTable]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleMouseMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      if (target.closest('[data-table-controls="true"]')) {
        if (hideTimerRef.current) {
          window.clearTimeout(hideTimerRef.current);
          hideTimerRef.current = null;
        }
        isInsideControlsRef.current = true;
        return;
      }
      isInsideControlsRef.current = false;

      const cell = target.closest('.tiptap-doc td, .tiptap-doc th') as HTMLTableCellElement | null;
      const table = (cell?.closest('table') ||
        target.closest('.tiptap-doc table')) as HTMLTableElement | null;

      if (table) {
        if (hideTimerRef.current) {
          window.clearTimeout(hideTimerRef.current);
          hideTimerRef.current = null;
        }
        hoveredTableRef.current = table;
        if (cell) {
          const tr = cell.closest('tr');
          const trs = Array.from(table.querySelectorAll('tr'));
          const rIdx = tr ? Math.max(0, trs.indexOf(tr)) : 0;
          const cells = tr
            ? Array.from(tr.children).filter(
                (el) => el.tagName === 'TD' || el.tagName === 'TH'
              )
            : [];
          const cIdx = Math.max(0, cells.indexOf(cell));
          hoveredRowIdxRef.current = rIdx;
          hoveredColIdxRef.current = cIdx;
        }
        setGeom(
          measureTable(
            table,
            hoveredRowIdxRef.current,
            hoveredColIdxRef.current
          )
        );
      } else if (!hideTimerRef.current && hoveredTableRef.current) {
        hideTimerRef.current = window.setTimeout(() => {
          hideTimerRef.current = null;
          if (isInsideControlsRef.current) return;
          const selInfo = getSelectionTableInfo();
          if (selInfo) {
            hoveredTableRef.current = selInfo.tableEl;
            hoveredRowIdxRef.current = selInfo.rowIdx;
            hoveredColIdxRef.current = selInfo.colIdx;
            setGeom(
              measureTable(selInfo.tableEl, selInfo.rowIdx, selInfo.colIdx)
            );
          } else {
            hoveredTableRef.current = null;
            setGeom(null);
          }
        }, 160);
      }
    };

    const handleMouseLeave = () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = window.setTimeout(() => {
        hideTimerRef.current = null;
        if (isInsideControlsRef.current) return;
        const selInfo = getSelectionTableInfo();
        if (selInfo) {
          hoveredTableRef.current = selInfo.tableEl;
          hoveredRowIdxRef.current = selInfo.rowIdx;
          hoveredColIdxRef.current = selInfo.colIdx;
          setGeom(
            measureTable(selInfo.tableEl, selInfo.rowIdx, selInfo.colIdx)
          );
        } else {
          hoveredTableRef.current = null;
          setGeom(null);
        }
      }, 160);
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseleave', handleMouseLeave);
    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseleave', handleMouseLeave);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [containerRef, getSelectionTableInfo, measureTable]);

  useEffect(() => {
    const onEditorUpdate = () => {
      requestAnimationFrame(() => syncGeometry());
    };
    editor.on('selectionUpdate', onEditorUpdate);
    editor.on('transaction', onEditorUpdate);
    window.addEventListener('resize', onEditorUpdate);
    return () => {
      editor.off('selectionUpdate', onEditorUpdate);
      editor.off('transaction', onEditorUpdate);
      window.removeEventListener('resize', onEditorUpdate);
    };
  }, [editor, syncGeometry]);

  const focusCell = (rowIdx: number, colIdx: number): boolean => {
    if (!geom) return false;
    const row = geom.rows[Math.max(0, Math.min(geom.rows.length - 1, rowIdx))];
    const cell = row?.cells[Math.max(0, Math.min((row?.cells.length || 1) - 1, colIdx))];
    if (!cell) return false;
    try {
      const pos = editor.view.posAtDOM(cell.el, 0);
      editor.chain().focus().setTextSelection(pos).run();
      return true;
    } catch {
      return false;
    }
  };

  const handleAddColAtBoundary = (boundaryIdx: number) => {
    if (!geom) return;
    const numCols = geom.colBounds.length - 1;
    if (boundaryIdx <= 0) {
      if (focusCell(geom.activeRowIdx, 0)) {
        editor.chain().focus().addColumnBefore().run();
      }
    } else if (boundaryIdx >= numCols) {
      if (focusCell(geom.activeRowIdx, numCols - 1)) {
        editor.chain().focus().addColumnAfter().run();
      }
    } else {
      if (focusCell(geom.activeRowIdx, boundaryIdx - 1)) {
        editor.chain().focus().addColumnAfter().run();
      }
    }
    setHoverColBoundary(null);
    requestAnimationFrame(() => syncGeometry());
  };

  const handleAddRowAtBoundary = (boundaryIdx: number) => {
    if (!geom) return;
    const numRows = geom.rowBounds.length - 1;
    if (boundaryIdx <= 0) {
      if (focusCell(0, geom.activeColIdx)) {
        editor.chain().focus().addRowBefore().run();
      }
    } else if (boundaryIdx >= numRows) {
      if (focusCell(numRows - 1, geom.activeColIdx)) {
        editor.chain().focus().addRowAfter().run();
      }
    } else {
      if (focusCell(boundaryIdx - 1, geom.activeColIdx)) {
        editor.chain().focus().addRowAfter().run();
      }
    }
    setHoverRowBoundary(null);
    requestAnimationFrame(() => syncGeometry());
  };

  const handleDeleteActiveRow = () => {
    if (!geom) return;
    if (!focusCell(geom.activeRowIdx, geom.activeColIdx)) return;
    if (geom.rows.length <= 1) {
      editor.chain().focus().deleteTable().run();
      hoveredTableRef.current = null;
      setGeom(null);
      return;
    }
    editor.chain().focus().deleteRow().run();
    requestAnimationFrame(() => syncGeometry());
  };

  const handleDeleteActiveCol = () => {
    if (!geom) return;
    if (!focusCell(geom.activeRowIdx, geom.activeColIdx)) return;
    const numCols = geom.colBounds.length - 1;
    if (numCols <= 1) {
      editor.chain().focus().deleteTable().run();
      hoveredTableRef.current = null;
      setGeom(null);
      return;
    }
    editor.chain().focus().deleteColumn().run();
    requestAnimationFrame(() => syncGeometry());
  };

  const handleDeleteTable = () => {
    if (!geom) return;
    if (!focusCell(geom.activeRowIdx, geom.activeColIdx)) return;
    editor.chain().focus().deleteTable().run();
    hoveredTableRef.current = null;
    setGeom(null);
  };

  if (!geom) return null;

  const numCols = geom.colBounds.length - 1;
  const numRows = geom.rowBounds.length - 1;
  const activeRow = geom.rows[geom.activeRowIdx];
  const activeCell = activeRow?.cells[geom.activeColIdx];
  const activeColCenter = activeCell
    ? activeCell.left + activeCell.width / 2
    : geom.left + geom.width / 2;
  const activeRowMid = activeRow
    ? activeRow.top + activeRow.height / 2
    : geom.top + geom.height / 2;

  return (
    <div
      data-table-controls="true"
      onMouseDown={(e) => e.preventDefault()}
      className="pointer-events-none absolute inset-0 z-20"
    >
      {/* Insertion Guide Lines when hovering a boundary + */}
      {hoverColBoundary !== null && geom.colBounds[hoverColBoundary] !== undefined && (
        <div
          style={{
            left: geom.colBounds[hoverColBoundary] - 1,
            top: geom.top,
            height: geom.height,
          }}
          className="absolute w-0.5 bg-[#059669] shadow-[0_0_0_1px_rgba(16,185,129,0.25)]"
        />
      )}

      {hoverRowBoundary !== null && geom.rowBounds[hoverRowBoundary] !== undefined && (
        <div
          style={{
            left: geom.left,
            top: geom.rowBounds[hoverRowBoundary] - 1,
            width: geom.width,
          }}
          className="absolute h-0.5 bg-[#059669] shadow-[0_0_0_1px_rgba(16,185,129,0.25)]"
        />
      )}

      {/* Top Column Boundary + Buttons (Left, Middle, Right) */}
      {geom.colBounds.map((x, idx) => {
        const label =
          idx === 0
            ? 'Add column on left'
            : idx === numCols
              ? 'Add column on right'
              : 'Insert column here';
        return (
          <button
            key={`col-bnd-${idx}`}
            type="button"
            title={label}
            aria-label={label}
            onMouseEnter={() => setHoverColBoundary(idx)}
            onMouseLeave={() => setHoverColBoundary(null)}
            onClick={() => handleAddColAtBoundary(idx)}
            style={{
              left: x - 10,
              top: geom.top - 10,
            }}
            className="pointer-events-auto absolute flex h-5 w-5 items-center justify-center rounded-full border border-[#A7F3D0] bg-white text-[#059669] shadow-xs transition hover:scale-110 hover:border-[#059669] hover:bg-[#059669] hover:text-white"
          >
            <Plus className="h-3 w-3 stroke-[2.5]" />
          </button>
        );
      })}

      {/* Left Row Boundary + Buttons (Top, Middle, Bottom) */}
      {geom.rowBounds.map((y, idx) => {
        const label =
          idx === 0
            ? 'Add row above'
            : idx === numRows
              ? 'Add row below'
              : 'Insert row here';
        return (
          <button
            key={`row-bnd-${idx}`}
            type="button"
            title={label}
            aria-label={label}
            onMouseEnter={() => setHoverRowBoundary(idx)}
            onMouseLeave={() => setHoverRowBoundary(null)}
            onClick={() => handleAddRowAtBoundary(idx)}
            style={{
              left: geom.left - 10,
              top: y - 10,
            }}
            className="pointer-events-auto absolute flex h-5 w-5 items-center justify-center rounded-full border border-[#A7F3D0] bg-white text-[#059669] shadow-xs transition hover:scale-110 hover:border-[#059669] hover:bg-[#059669] hover:text-white"
          >
            <Plus className="h-3 w-3 stroke-[2.5]" />
          </button>
        );
      })}

      {/* Active/Hovered Column Quick Pill (+Left, -Col, +Right) */}
      <div
        style={{
          left: Math.max(geom.left, Math.min(geom.left + geom.width - 108, activeColCenter - 54)),
          top: geom.top - 36,
        }}
        className="pointer-events-auto absolute inline-flex items-center gap-0.5 rounded-lg border border-[#CFE4D8] bg-white px-1 py-0.5 text-[11px] font-semibold text-[#0F1F18] shadow-sm"
      >
        <button
          type="button"
          title="Add column left"
          onClick={() => handleAddColAtBoundary(geom.activeColIdx)}
          className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[#059669] hover:bg-[#ECFDF5]"
        >
          <Plus className="h-3 w-3" />
          <span>←</span>
        </button>
        <span className="h-3 w-px bg-[#E2E8F0]" />
        <button
          type="button"
          title={numCols <= 1 ? 'Delete table' : 'Delete this column'}
          onClick={handleDeleteActiveCol}
          className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[#DC2626] hover:bg-[#FEF2F2]"
        >
          <Minus className="h-3 w-3" />
          <span>Col</span>
        </button>
        <span className="h-3 w-px bg-[#E2E8F0]" />
        <button
          type="button"
          title="Add column right"
          onClick={() => handleAddColAtBoundary(geom.activeColIdx + 1)}
          className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[#059669] hover:bg-[#ECFDF5]"
        >
          <span>→</span>
          <Plus className="h-3 w-3" />
        </button>
      </div>

      {/* Active/Hovered Row Delete Button on the right of the row */}
      <button
        type="button"
        title={numRows <= 1 ? 'Delete table' : 'Delete this row'}
        aria-label="Delete row"
        onClick={handleDeleteActiveRow}
        style={{
          left: Math.min(geom.containerWidth - 58, geom.left + geom.width + 8),
          top: activeRowMid - 12,
        }}
        className="pointer-events-auto absolute inline-flex h-6 items-center gap-1 rounded-md border border-[#FECACA] bg-white px-1.5 text-[11px] font-semibold text-[#DC2626] shadow-xs transition hover:border-[#EF4444] hover:bg-[#FEF2F2]"
      >
        <Minus className="h-3 w-3" />
        <span>Row</span>
      </button>

      {/* Top-Right Delete Table Button */}
      <button
        type="button"
        title="Delete entire table"
        aria-label="Delete entire table"
        onClick={handleDeleteTable}
        style={{
          left: Math.min(geom.containerWidth - 28, geom.left + geom.width + 8),
          top: geom.top - 32,
        }}
        className="pointer-events-auto absolute inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#FECACA] bg-white text-[#DC2626] shadow-xs transition hover:border-[#EF4444] hover:bg-[#FEF2F2]"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
