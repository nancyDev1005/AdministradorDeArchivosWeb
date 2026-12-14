
const gridStates = new WeakMap();
const INTERNAL_CLIPBOARD_TYPE = "application/x-inventarioweb-cells";

export function getCellAddress(row, col) {
    let result = "";
    let number = col + 1;

    while (number > 0) {
        let remainder = (number - 1) % 26;
        result = String.fromCharCode(65 + remainder) + result;
        number = Math.floor((number - 1) / 26);
    }

    return result + (row + 1);
}

export function attachGridEvents(grid, callbacks) {
    let state = gridStates.get(grid);

    if (state) {
        state.callbacks = callbacks;
        state.anchorAddress = callbacks.activeAddress || state.anchorAddress;
        state.activeAddress = callbacks.activeAddress || state.activeAddress;
        state.selectedAddresses = new Set(
            callbacks.activeAddress ? [callbacks.activeAddress] : []
        );
        state.selectionMode = "single";
        return;
    }

    state = {
        callbacks,
        anchorAddress: callbacks.activeAddress || null,
        activeAddress: callbacks.activeAddress || null,
        selectedAddresses: new Set(
            callbacks.activeAddress ? [callbacks.activeAddress] : []
        ),
        selectionMode: "single",
        isDragging: false
    };
    gridStates.set(grid, state);

    grid.addEventListener("focusin", event => {
        const cell = event.target.closest("td[data-address]");
        if (!cell) return;
        if (cell.classList.contains("selected-cell")) return;

        state.anchorAddress = cell.dataset.address;
        selectRange(grid, cell, cell, state);
    });

    grid.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;

        const cell = event.target.closest("td[data-address]");
        if (!cell) return;

        if (event.ctrlKey || event.metaKey) {
            state.isDragging = false;
            grid.classList.remove("selecting-cells");
            toggleCellSelection(grid, cell, state);
            return;
        }

        if (!event.shiftKey || !state.anchorAddress) {
            state.anchorAddress = cell.dataset.address;
        }

        const anchor = findCell(grid, state.anchorAddress) || cell;
        selectRange(grid, anchor, cell, state);
        state.isDragging = true;
        grid.classList.add("selecting-cells");
    });

    grid.addEventListener("pointermove", event => {
        if (!state.isDragging || !(event.buttons & 1)) return;

        const cell = event.target.closest("td[data-address]");
        if (!cell || cell.dataset.address === state.activeAddress) return;

        const anchor = findCell(grid, state.anchorAddress);
        if (anchor) {
            selectRange(grid, anchor, cell, state);
        }
    });

    const stopSelecting = () => {
        state.isDragging = false;
        grid.classList.remove("selecting-cells");
    };
    window.addEventListener("pointerup", stopSelecting);
    window.addEventListener("pointercancel", stopSelecting);

    grid.addEventListener("keydown", event => {
        const cell = event.target.closest("td[data-address]");
        if (!cell) return;

        const isTab = event.key === "Tab";
        const isEnter = event.key === "Enter";
        const isArrow = [
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown"
        ].includes(event.key);

        if (!isTab && !isEnter && !isArrow) return;

        event.preventDefault();

        const row = cell.parentElement;
        const rowIndex = row.sectionRowIndex;
        const columnIndex = cell.cellIndex - 1;
        let rowOffset = 0;
        let colOffset = 0;

        if (isTab) {
            colOffset = event.shiftKey ? -1 : 1;
        } else if (isEnter) {
            rowOffset = event.shiftKey ? -1 : 1;
        } else if (event.key === "ArrowLeft") {
            colOffset = -1;
        } else if (event.key === "ArrowRight") {
            colOffset = 1;
        } else if (event.key === "ArrowUp") {
            rowOffset = -1;
        } else {
            rowOffset = 1;
        }

        let target;
        if (isArrow && event.ctrlKey && event.shiftKey) {
            target = findCtrlShiftTarget(grid, cell, event.key);
        } else {
            const targetRow = grid.tBodies[0].rows[rowIndex + rowOffset];
            target = targetRow?.cells[columnIndex + colOffset + 1];
        }

        if (target?.tagName !== "TD") return;

        if (isArrow && event.shiftKey) {
            const anchor = findCell(grid, state.anchorAddress) || cell;
            selectRange(grid, anchor, target, state);
        } else {
            state.anchorAddress = target.dataset.address;
            selectRange(grid, target, target, state);
        }

        target.focus();

        const range = document.createRange();
        range.selectNodeContents(target);
        range.collapse(false);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    });

    grid.addEventListener("input", event => {
        const cell = event.target.closest("td[data-address]");
        if (!cell) return;

        state.callbacks.onChange(
            cell.dataset.address,
            cell.innerText
        );
    });

    grid.addEventListener("copy", event => {
        if (!event.clipboardData) return;

        const textSelection = window.getSelection();
        if (textSelection && !textSelection.isCollapsed) return;

        const selectedCells = Array.from(state.selectedAddresses)
            .map(address => findCell(grid, address))
            .filter(Boolean);

        if (!selectedCells.length) return;

        const positions = selectedCells.map(cell => ({
            cell,
            row: cell.parentElement.sectionRowIndex,
            column: cell.cellIndex - 1
        }));
        const firstRow = Math.min(...positions.map(position => position.row));
        const lastRow = Math.max(...positions.map(position => position.row));
        const firstColumn = Math.min(...positions.map(position => position.column));
        const lastColumn = Math.max(...positions.map(position => position.column));
        const rowCount = lastRow - firstRow + 1;
        const columnCount = lastColumn - firstColumn + 1;
        const values = Array.from(
            { length: rowCount },
            () => Array(columnCount).fill("")
        );
        const selected = Array.from(
            { length: rowCount },
            () => Array(columnCount).fill(false)
        );

        positions.forEach(({ cell, row, column }) => {
            values[row - firstRow][column - firstColumn] = cell.innerText;
            selected[row - firstRow][column - firstColumn] = true;
        });

        const clipboardData = { values, selected };
        const plainText = values
            .map(row => row.join("\t"))
            .join("\n");

        event.clipboardData.setData("text/plain", plainText);
        try {
            event.clipboardData.setData(
                INTERNAL_CLIPBOARD_TYPE,
                JSON.stringify(clipboardData)
            );
        } catch (error) {
            console.warn("No se pudo guardar el formato interno del portapapeles.", error);
        }
        event.preventDefault();
    });

    grid.addEventListener("paste", event => {
        const cell = event.target.closest("td[data-address]");
        if (!cell) return;

        const clipboardData = event.clipboardData;
        if (!clipboardData) return;

        let values;
        let selected;
        const internalText = clipboardData.getData(INTERNAL_CLIPBOARD_TYPE);

        if (internalText) {
            const internalData = parseInternalClipboard(internalText);
            if (internalData) {
                values = internalData.values;
                selected = internalData.selected;
            }
        }

        if (!values) {
            const text = clipboardData.getData("text/plain");
            if (!text) return;

            const rows = text.replace(/\r\n?/g, "\n").split("\n");
            if (rows[rows.length - 1] === "") rows.pop();
            values = rows.map(row => row.split("\t"));
        }

        event.preventDefault();
        state.anchorAddress = cell.dataset.address;
        state.activeAddress = cell.dataset.address;
        state.callbacks.onPaste(
            cell.parentElement.sectionRowIndex,
            cell.cellIndex - 1,
            values,
            selected
        );
    });
}

function findCell(grid, address) {
    if (!address) return null;
    return grid.querySelector(`td[data-address="${address}"]`);
}

function parseInternalClipboard(text) {
    let data;
    try {
        data = JSON.parse(text);
    } catch (error) {
        console.warn("El contenido interno del portapapeles no es válido.", error);
        return null;
    }

    if (
        !Array.isArray(data?.values) ||
        !Array.isArray(data?.selected) ||
        !data.values.length ||
        data.values.length !== data.selected.length ||
        !data.values.every((row, index) =>
            Array.isArray(row) &&
            row.length > 0 &&
            Array.isArray(data.selected[index]) &&
            row.length === data.selected[index].length
        )
    ) {
        console.warn("El contenido interno del portapapeles tiene un formato no válido.");
        return null;
    }

    return {
        values: data.values.map(row => row.map(value => String(value ?? ""))),
        selected: data.selected.map(row => row.map(Boolean))
    };
}

function findCtrlShiftTarget(grid, cell, key) {
    const rowIndex = cell.parentElement.sectionRowIndex;
    const columnIndex = cell.cellIndex - 1;
    const isVertical = key === "ArrowUp" || key === "ArrowDown";
    const step = key === "ArrowUp" || key === "ArrowLeft" ? -1 : 1;
    const rowLimit = grid.tBodies[0].rows.length;
    const columnLimit = grid.tBodies[0].rows[0].cells.length - 1;
    const limit = isVertical ? rowLimit : columnLimit;
    let lastFilledCell = null;
    let edgeCell = cell;

    for (
        let position = (isVertical ? rowIndex : columnIndex) + step;
        position >= 0 && position < limit;
        position += step
    ) {
        const row = isVertical ? position : rowIndex;
        const column = isVertical ? columnIndex : position;
        const candidate = grid.tBodies[0].rows[row]?.cells[column + 1];
        if (!candidate) break;

        edgeCell = candidate;
        if (candidate.innerText.trim()) {
            lastFilledCell = candidate;
        }
    }

    return lastFilledCell || edgeCell;
}

function selectRange(grid, anchorCell, activeCell, state) {
    const anchorRow = anchorCell.parentElement.sectionRowIndex;
    const anchorColumn = anchorCell.cellIndex - 1;
    const activeRow = activeCell.parentElement.sectionRowIndex;
    const activeColumn = activeCell.cellIndex - 1;
    const firstRow = Math.min(anchorRow, activeRow);
    const lastRow = Math.max(anchorRow, activeRow);
    const firstColumn = Math.min(anchorColumn, activeColumn);
    const lastColumn = Math.max(anchorColumn, activeColumn);
    const isRange = firstRow !== lastRow || firstColumn !== lastColumn;

    grid.querySelectorAll(
        ".selected-cell, .range-selected, .multi-selected"
    ).forEach(item => {
        item.classList.remove("selected-cell");
        item.classList.remove("range-selected");
        item.classList.remove("multi-selected");
    });

    state.selectedAddresses = new Set();
    state.selectionMode = isRange ? "range" : "single";
    if (isRange) {
        for (let row = firstRow; row <= lastRow; row++) {
            for (let column = firstColumn; column <= lastColumn; column++) {
                const cell = grid.tBodies[0].rows[row].cells[column + 1];
                cell.classList.add("range-selected");
                state.selectedAddresses.add(cell.dataset.address);
            }
        }
    } else {
        state.selectedAddresses.add(activeCell.dataset.address);
    }

    activeCell.classList.add("selected-cell");
    state.activeAddress = activeCell.dataset.address;
    state.callbacks.onSelect(
        activeCell.dataset.address,
        activeCell.innerText,
        activeCell
    );
}

function toggleCellSelection(grid, cell, state) {
    const selectedAddresses = new Set(state.selectedAddresses);

    if (!selectedAddresses.size && state.activeAddress) {
        selectedAddresses.add(state.activeAddress);
    }

    if (selectedAddresses.has(cell.dataset.address)) {
        selectedAddresses.delete(cell.dataset.address);
    } else {
        selectedAddresses.add(cell.dataset.address);
    }

    if (!selectedAddresses.size) {
        selectedAddresses.add(cell.dataset.address);
    }

    state.selectedAddresses = selectedAddresses;
    state.selectionMode = "multiple";
    state.anchorAddress = cell.dataset.address;
    state.activeAddress = cell.dataset.address;

    grid.querySelectorAll(
        ".selected-cell, .range-selected, .multi-selected"
    ).forEach(item => {
        item.classList.remove("selected-cell");
        item.classList.remove("range-selected");
        item.classList.remove("multi-selected");
    });

    grid.querySelectorAll("td[data-address]").forEach(item => {
        if (selectedAddresses.has(item.dataset.address)) {
            item.classList.add("multi-selected");
        }
    });

    cell.classList.add("selected-cell");
    state.callbacks.onSelect(
        cell.dataset.address,
        cell.innerText,
        cell
    );
}

export function applyCellStyle(cell, property, value) {
    if (!cell) return;

    const styles = {
        bold: () => {
            cell.style.fontWeight = typeof value === "boolean"
                ? value ? "bold" : "normal"
                : cell.style.fontWeight === "bold" ? "normal" : "bold";
        },

        italic: () => {
            cell.style.fontStyle = typeof value === "boolean"
                ? value ? "italic" : "normal"
                : cell.style.fontStyle === "italic" ? "normal" : "italic";
        },

        underline: () => {
            cell.style.textDecoration = typeof value === "boolean"
                ? value ? "underline" : "none"
                : cell.style.textDecoration === "underline" ? "none" : "underline";
        },

        color: () => {
            cell.style.color = value;
        },

        background: () => {
            cell.style.backgroundColor = value;
        },

        align: () => {
            cell.style.textAlign = value;
        }
    };

    if (styles[property]) {
        styles[property]();
    }
}

export function updateFormulaBar(address, value) {
    document.getElementById("cellAddress").value = address;
    document.getElementById("formulaInput").value = value;
}
