import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

/**
 * Measure the rendered header cells and return the left offset of the first
 * `columnCount` columns. Used for CSS position: sticky freezing.
 */
const useStickyColumns = (tableRef, columnCount, dependencyKey) => {
    const [offsets, setOffsets] = useState([]);

    const measure = useCallback(() => {
        const table = tableRef.current;
        if (!table || columnCount < 1) {
            setOffsets((previous) => (previous.length ? [] : previous));
            return;
        }

        const cells = table.querySelectorAll('thead tr:first-child th');
        const next = [];
        let left = 0;

        for (let index = 0; index < columnCount; index += 1) {
            const cell = cells[index];
            if (!cell) break;
            next.push(left);
            left += cell.getBoundingClientRect().width;
        }

        setOffsets((previous) => {
            const unchanged = previous.length === next.length
                && previous.every((value, index) => Math.abs(value - next[index]) < 0.5);

            return unchanged ? previous : next;
        });
    }, [tableRef, columnCount]);

    // Re-measure after every commit. Column widths can change when data rows
    // arrive (or when a page is loaded), and stale offsets make frozen columns
    // overlap or leave a visible gap between them.
    useLayoutEffect(() => {
        measure();
    });

    useEffect(() => {
        const table = tableRef.current;
        if (!table || typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', measure);
            return () => window.removeEventListener('resize', measure);
        }

        const observer = new ResizeObserver(measure);
        const cells = table.querySelectorAll('thead tr:first-child th');

        observer.observe(table);
        for (let index = 0; index < Math.min(columnCount, cells.length); index += 1) {
            observer.observe(cells[index]);
        }

        return () => observer.disconnect();
    }, [measure, dependencyKey, columnCount, tableRef]);

    return offsets;
};

export default useStickyColumns;
