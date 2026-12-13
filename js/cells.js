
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

    grid.addEventListener("focusin", event => {
        const cell = event.target.closest("td[data-address]");
        if (!cell) return;

        selectCell(cell, callbacks);
    });

    grid.addEventListener("click", event => {
        const cell = event.target.closest("td[data-address]");
        if (!cell) return;

        selectCell(cell, callbacks);
    });

    grid.addEventListener("input", event => {
        const cell = event.target.closest("td[data-address]");
        if (!cell) return;

        callbacks.onChange(
            cell.dataset.address,
            cell.innerText
        );
    });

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

        const targetRow = grid.tBodies[0].rows[row.sectionRowIndex + rowOffset];
        const target = targetRow?.cells[cell.cellIndex + colOffset];

        if (target?.tagName !== "TD") return;

        selectCell(target, callbacks);
        target.focus();

        const range = document.createRange();
        range.selectNodeContents(target);
        range.collapse(false);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    });

    grid.addEventListener("paste", event => {
        const cell = event.target.closest("td[data-address]");
        if (!cell) return;

        event.preventDefault();

        const text = event.clipboardData?.getData("text/plain") || "";
        const rows = text.replace(/\r/g, "").split("\n");

        let startRow = cell.parentElement;
        let startIndex = cell.cellIndex;

        rows.forEach((rowText, rowOffset) => {
            const targetRow = startRow.sectionRowIndex + rowOffset;
            const gridRow = grid.tBodies[0].rows[targetRow];
            if (!gridRow) return;

            rowText.split("\t").forEach((value, colOffset) => {
                const targetCell = gridRow.cells[startIndex + colOffset];
                if (!targetCell) return;

                targetCell.innerText = value;
                callbacks.onChange(targetCell.dataset.address, value);
            });
        });

        selectCell(cell, callbacks);
    });
}

function selectCell(cell, callbacks) {
    const grid = cell.closest("table");

    grid.querySelectorAll(".selected-cell").forEach(item => {
        item.classList.remove("selected-cell");
    });

    cell.classList.add("selected-cell");

    callbacks.onSelect(
        cell.dataset.address,
        cell.innerText,
        cell
    );
}

export function applyCellStyle(cell, property, value) {
    if (!cell) return;

    const styles = {
        bold: () => {
            cell.style.fontWeight =
                cell.style.fontWeight === "bold" ? "normal" : "bold";
        },

        italic: () => {
            cell.style.fontStyle =
                cell.style.fontStyle === "italic" ? "normal" : "italic";
        },

        underline: () => {
            cell.style.textDecoration =
                cell.style.textDecoration === "underline"
                    ? "none"
                    : "underline";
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
