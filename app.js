const input = document.getElementById("input");
      const output = document.getElementById("output");
      const lineNumbers = document.getElementById("lineNumbers");
      const status = document.getElementById("status");
      const table = document.getElementById("logTable");
      const tableStatus = document.getElementById("tableStatus");
      const fieldFilters = document.getElementById("fieldFilters");
      const fileInput = document.getElementById("file-input");
      const uploadButton = document.getElementById("upload-log");
      const tabOutput = document.getElementById("tab-output");
      const tabTable = document.getElementById("tab-table");
      const panelOutput = document.getElementById("panel-output");
      const panelTable = document.getElementById("panel-table");
      let uploadedLogContent = "";
      let suppressInputClear = false;
      let allIisFields = [];
      let allIisRows = [];
      let fieldValueOptions = new Map();
      let fieldValueSelections = new Map();
      let fieldValueDrafts = new Map();
      let activeVisibleFields = null;

      const prettyJson = () => {
        try {
          const parsed = JSON.parse(input.value);
          const formatted = JSON.stringify(parsed, null, 2);
          output.textContent = formatted;
          updateLineNumbers();
          setStatus("JSON formatted successfully.");
          activateTab("output");
        } catch (error) {
          setStatus(`JSON error: ${error.message}`, true);
        }
      };

      const formatXml = (xmlString) => {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlString, "application/xml");
        if (xmlDoc.getElementsByTagName("parsererror").length) {
          throw new Error("Invalid XML. Check for missing tags or mismatched syntax.");
        }

        const serializer = new XMLSerializer();
        const raw = serializer.serializeToString(xmlDoc);
        const formatted = raw
          .replace(/(>)(<)(\/*)/g, "$1\n$2$3")
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);

        let indent = 0;
        const pretty = formatted
          .map((line) => {
            if (line.match(/^<\/\w/)) {
              indent = Math.max(indent - 1, 0);
            }
            const padding = "  ".repeat(indent);
            if (line.match(/^<\w[^>]*[^\/]>$/)) {
              indent += 1;
            }
            return padding + line;
          })
          .join("\n");

        return pretty;
      };

      const prettyXml = () => {
        try {
          const formatted = formatXml(input.value);
          output.textContent = formatted;
          updateLineNumbers();
          setStatus("XML formatted successfully.");
          activateTab("output");
        } catch (error) {
          setStatus(`XML error: ${error.message}`, true);
        }
      };

      const decodeIisValue = (field, value) => {
        if (!value || value === "-") {
          return "-";
        }

        if (field === "cs(User-Agent)" || field === "cs(Referer)" || field === "cs-uri-query") {
          const plusAsSpace = value.replace(/\+/g, " ");
          try {
            return decodeURIComponent(plusAsSpace);
          } catch (error) {
            return plusAsSpace;
          }
        }

        return value;
      };

      const renderIisTable = (fields, rows) => {
        const head = table.querySelector("thead");
        const body = table.querySelector("tbody");
        head.textContent = "";
        body.textContent = "";

        let colgroup = table.querySelector("colgroup");
        if (!colgroup) {
          colgroup = document.createElement("colgroup");
          table.insertBefore(colgroup, head);
        }
        colgroup.textContent = "";
        fields.forEach(() => {
          const col = document.createElement("col");
          col.style.width = "160px";
          colgroup.appendChild(col);
        });

        const headRow = document.createElement("tr");
        fields.forEach((field) => {
          const th = document.createElement("th");
          th.dataset.field = field;

          const wrapper = document.createElement("div");
          wrapper.className = "th-content";

          const title = document.createElement("span");
          title.textContent = field;
          wrapper.appendChild(title);

          const filterButton = document.createElement("button");
          filterButton.type = "button";
          filterButton.className = "filter-button";
          filterButton.textContent = "F";
          filterButton.addEventListener("click", (event) => {
            event.stopPropagation();
            toggleFilterMenu(th);
          });
          wrapper.appendChild(filterButton);
          th.appendChild(wrapper);

          const menu = document.createElement("div");
          menu.className = "filter-menu";
          menu.dataset.field = field;
          menu.addEventListener("click", (event) => event.stopPropagation());
          const actions = document.createElement("div");
          actions.className = "filter-menu-actions";
          const selectAllButton = document.createElement("button");
          selectAllButton.type = "button";
          selectAllButton.textContent = "Select All";
          selectAllButton.addEventListener("click", () => {
            setFieldMenuSelection(menu, true);
          });
          const cancelAllButton = document.createElement("button");
          cancelAllButton.type = "button";
          cancelAllButton.textContent = "Cancel All";
          cancelAllButton.addEventListener("click", () => {
            setFieldMenuSelection(menu, false);
          });
          actions.appendChild(selectAllButton);
          actions.appendChild(cancelAllButton);
          menu.appendChild(actions);
          const options = fieldValueOptions.get(field) || [];
          const selections = fieldValueSelections.get(field) || new Set();
          options.forEach((value) => {
            const label = document.createElement("label");
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.value = value;
            checkbox.checked = selections.has(value);
            checkbox.addEventListener("change", () => {
              updateFieldSelection(field, value, checkbox.checked);
            });
            label.appendChild(checkbox);
            label.append(value || "-");
            menu.appendChild(label);
          });
          th.appendChild(menu);

          headRow.appendChild(th);
        });
        head.appendChild(headRow);

        const fragment = document.createDocumentFragment();
        rows.forEach((row) => {
          const tr = document.createElement("tr");
          row.forEach((value) => {
            const td = document.createElement("td");
            td.textContent = value;
            tr.appendChild(td);
          });
          fragment.appendChild(tr);
        });
        body.appendChild(fragment);
        attachColumnResizers();
      };

      const renderFieldFilters = (fields, visibleFields) => {
        fieldFilters.textContent = "";
        if (!fields.length) {
          return;
        }

        fields.forEach((field) => {
          const label = document.createElement("label");
          const checkbox = document.createElement("input");
          checkbox.type = "checkbox";
          checkbox.value = field;
          checkbox.checked = visibleFields.has(field);
          label.appendChild(checkbox);
          label.append(field);
          fieldFilters.appendChild(label);
        });
      };

      const buildFieldValueOptions = (fields, rows) => {
        const map = new Map();
        fields.forEach((field, index) => {
          const values = Array.from(new Set(rows.map((row) => row[index]))).sort();
          map.set(field, values);
        });
        return map;
      };

      const updateFieldSelection = (field, value, isSelected) => {
        if (!fieldValueDrafts.has(field)) {
          fieldValueDrafts.set(field, new Set(fieldValueSelections.get(field) || []));
        }
        const selection = fieldValueDrafts.get(field);
        if (isSelected) {
          selection.add(value);
        } else {
          selection.delete(value);
        }
      };

      const setFieldMenuSelection = (menu, isSelected) => {
        const field = menu.dataset.field;
        if (!field) {
          return;
        }
        if (!fieldValueDrafts.has(field)) {
          fieldValueDrafts.set(field, new Set(fieldValueSelections.get(field) || []));
        }
        menu.querySelectorAll("input[type=checkbox]").forEach((checkbox) => {
          checkbox.checked = isSelected;
          updateFieldSelection(field, checkbox.value, isSelected);
        });
      };

      const closeAllFilterMenus = () => {
        let shouldApply = false;
        table.querySelectorAll(".filter-menu.open").forEach((menu) => {
          if (menu.dataset.pendingApply === "true") {
            menu.dataset.pendingApply = "false";
            commitFieldDraft(menu.dataset.field);
            shouldApply = true;
          }
          menu.classList.remove("open");
        });
        if (shouldApply) {
          applyFilters();
        }
      };

      const toggleFilterMenu = (th) => {
        const menu = th.querySelector(".filter-menu");
        if (!menu) {
          return;
        }
        const isOpen = menu.classList.contains("open");
        closeAllFilterMenus();
        if (!isOpen) {
          if (!fieldValueDrafts.has(menu.dataset.field)) {
            fieldValueDrafts.set(menu.dataset.field, new Set(fieldValueSelections.get(menu.dataset.field) || []));
          }
          menu.classList.add("open");
          menu.dataset.pendingApply = "true";
        }
      };

      const getVisibleFields = () => {
        const selected = new Set(
          Array.from(fieldFilters.querySelectorAll("input:checked")).map((input) => input.value)
        );
        return allIisFields.filter((field) => selected.has(field));
      };

      const filterRowsByContent = () =>
        allIisRows.filter((row) =>
          allIisFields.every((field, index) => {
            const allowed = fieldValueSelections.get(field);
            if (!allowed) {
              return true;
            }
            if (allowed.size === 0) {
              return false;
            }
            return allowed.has(row[index]);
          })
        );

      const commitFieldDraft = (field) => {
        if (!field) {
          return;
        }
        const draft = fieldValueDrafts.get(field);
        if (!draft) {
          return;
        }
        fieldValueSelections.set(field, new Set(draft));
        fieldValueDrafts.delete(field);
      };

      const applyFilters = () => {
        const visibleFields = activeVisibleFields ?? getVisibleFields();
        const visibleIndexes = visibleFields.map((field) => allIisFields.indexOf(field));
        const filteredRows = filterRowsByContent();
        const visibleRows = filteredRows.map((row) => visibleIndexes.map((idx) => row[idx]));
        renderIisTable(visibleFields, visibleRows);
        setTableStatus(`Showing ${visibleRows.length} entries with ${visibleFields.length} fields.`);
      };

      const applyVisibleFields = () => {
        activeVisibleFields = getVisibleFields();
        applyFilters();
      };

      const attachColumnResizers = () => {
        const headerCells = table.querySelectorAll("thead th");
        const cols = table.querySelectorAll("colgroup col");
        headerCells.forEach((th, index) => {
          let resizer = th.querySelector(".col-resizer");
          if (!resizer) {
            resizer = document.createElement("span");
            resizer.className = "col-resizer";
            th.appendChild(resizer);
          }
          resizer.onmousedown = (event) => {
            event.preventDefault();
            const startX = event.clientX;
            const startWidth = cols[index].getBoundingClientRect().width;
            const minWidth = 80;
            document.body.classList.add("resizing");
            const onMouseMove = (moveEvent) => {
              const delta = moveEvent.clientX - startX;
              const newWidth = Math.max(minWidth, startWidth + delta);
              cols[index].style.width = `${newWidth}px`;
            };
            const onMouseUp = () => {
              document.body.classList.remove("resizing");
              window.removeEventListener("mousemove", onMouseMove);
              window.removeEventListener("mouseup", onMouseUp);
            };
            window.addEventListener("mousemove", onMouseMove);
            window.addEventListener("mouseup", onMouseUp);
          };
        });
      };

      const setTableStatus = (message, isError = false) => {
        tableStatus.textContent = message;
        tableStatus.classList.toggle("error", isError);
      };

      const getLogInput = () => {
        if (uploadedLogContent) {
          return uploadedLogContent.trim();
        }
        return input.value.trim();
      };

      const parseIisLog = () => {
        const raw = getLogInput();
        if (!raw) {
          setTableStatus("No IIS log content to parse.", true);
          setStatus("Paste IIS log into the input first.", true);
          return;
        }

        const lines = raw.split(/\r?\n/).filter(Boolean);
        const fieldsLine = lines.find((line) => line.startsWith("#Fields:"));
        if (!fieldsLine) {
          setTableStatus("IIS log error: #Fields line not found.", true);
          setStatus("IIS log error: missing #Fields line.", true);
          return;
        }

        const fields = fieldsLine.replace("#Fields:", "").trim().split(/\s+/);
        const dataLines = lines.filter((line) => !line.startsWith("#"));

        const rows = dataLines.map((line) => {
          const parts = line.split(/\s+/);
          if (parts.length > fields.length) {
            const head = parts.slice(0, fields.length - 1);
            head.push(parts.slice(fields.length - 1).join(" "));
            return head.map((value, index) => decodeIisValue(fields[index], value));
          }

          return fields.map((field, index) => decodeIisValue(field, parts[index]));
        });

        allIisFields = fields;
        allIisRows = rows;
        fieldValueOptions = buildFieldValueOptions(fields, rows);
        fieldValueSelections = new Map(
          Array.from(fieldValueOptions.entries()).map(([field, values]) => [field, new Set(values)])
        );
        fieldValueDrafts = new Map();
        activeVisibleFields = fields;
        renderFieldFilters(fields, new Set(fields));
        applyFilters();
        setStatus("IIS log parsed into table.");
        activateTab("table");
      };

      const setStatus = (message, isError = false) => {
        status.textContent = message;
        status.classList.toggle("error", isError);
      };

      const loadSample = () => {
        input.value = `{
  "orderId": 8421,
  "customer": {
    "name": "Ava Torres",
    "email": "ava.torres@example.com"
  },
  "items": [
    { "sku": "TRV-01", "qty": 2 },
    { "sku": "MUG-02", "qty": 1 }
  ]
}`;
        output.textContent = "Sample JSON loaded. Click Prettify JSON.";
        updateLineNumbers();
        setStatus("Sample loaded.");
      };

      const clearAll = () => {
        input.value = "";
        output.textContent = "Your formatted text will appear here.";
        updateLineNumbers();
        renderIisTable([], []);
        setTableStatus("Paste IIS log and click Parse IIS Log.");
        uploadedLogContent = "";
        allIisFields = [];
        allIisRows = [];
        fieldValueOptions = new Map();
        fieldValueSelections = new Map();
        fieldValueDrafts = new Map();
        activeVisibleFields = null;
        fieldFilters.textContent = "";
        setStatus("Cleared.");
      };

      const copyOutput = async () => {
        try {
          await navigator.clipboard.writeText(output.textContent);
          setStatus("Output copied to clipboard.");
        } catch (error) {
          setStatus("Copy failed. Select the text and copy manually.", true);
        }
      };

      const handleFileUpload = (event) => {
        const file = event.target.files[0];
        if (!file) {
          return;
        }

        const reader = new FileReader();
        reader.onload = () => {
          uploadedLogContent = String(reader.result || "");
          const previewLines = uploadedLogContent.split(/\r?\n/).slice(0, 10);
          const previewText = previewLines.join("\n");
          suppressInputClear = true;
          input.value = previewText;
          output.textContent = "Log file loaded. Click Parse IIS Log.";
          updateLineNumbers();
          setStatus(`Loaded ${file.name}.`);
          setTableStatus("Ready to parse the uploaded log.");
        };
        reader.onerror = () => {
          setStatus("Failed to read the file. Please try again.", true);
        };
        reader.readAsText(file);
      };

      const activateTab = (tabName) => {
        const isOutput = tabName === "output";
        tabOutput.classList.toggle("active", isOutput);
        tabTable.classList.toggle("active", !isOutput);
        panelOutput.classList.toggle("active", isOutput);
        panelTable.classList.toggle("active", !isOutput);
      };

      document.getElementById("pretty-json").addEventListener("click", prettyJson);
      document.getElementById("pretty-xml").addEventListener("click", prettyXml);
      document.getElementById("parse-iis").addEventListener("click", parseIisLog);
      uploadButton.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", handleFileUpload);
      document.getElementById("sample").addEventListener("click", loadSample);
      document.getElementById("clear").addEventListener("click", clearAll);
      document.getElementById("copy").addEventListener("click", copyOutput);
      document.getElementById("apply-visible-fields").addEventListener("click", applyVisibleFields);
      tabOutput.addEventListener("click", () => activateTab("output"));
      tabTable.addEventListener("click", () => activateTab("table"));
      input.addEventListener("input", () => {
        if (suppressInputClear) {
          suppressInputClear = false;
          return;
        }
        uploadedLogContent = "";
      });

      const updateLineNumbers = () => {
        const lines = output.textContent.split("\n").length || 1;
        lineNumbers.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
      };

      output.addEventListener("scroll", () => {
        lineNumbers.scrollTop = output.scrollTop;
      });

      updateLineNumbers();
