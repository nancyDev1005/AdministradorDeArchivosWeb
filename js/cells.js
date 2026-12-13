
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
