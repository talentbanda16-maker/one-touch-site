// js/forms.js

document.addEventListener('DOMContentLoaded', () => {
    const submissionForm = document.getElementById('submission-form');
    const activeUser = JSON.parse(localStorage.getItem('ot_active_user') || localStorage.getItem('ot_session') || '{}');
    const role = activeUser.role || 'Staff';

    initStaffForm(role);
    loadFormDraft(role);

    // Normalize phase option values on load to prevent N/A data mapping mismatches
    const phaseSelectEl = document.getElementById('select-phase');
    if (phaseSelectEl) {
        Array.from(phaseSelectEl.options).forEach(opt => {
            if (opt.value === '1' || opt.value.toLowerCase() === 'phase 1') opt.value = 'Phase 1';
            if (opt.value === '2' || opt.value.toLowerCase() === 'phase 2') opt.value = 'Phase 2';
        });
    }

    if (submissionForm) {
        submissionForm.addEventListener('input', () => saveFormDraft());
        submissionForm.addEventListener('change', () => saveFormDraft());

        submissionForm.addEventListener('submit', (e) => {
            e.preventDefault();

            // Re-read the active user at submit time — the outer `role`/`activeUser`
            // above are captured once at page load (before login happens in this
            // single-page app), so they can go stale. Always use these two instead
            // of the outer `role`/`activeUser` inside this handler.
            const currentUser = JSON.parse(localStorage.getItem('ot_active_user') || localStorage.getItem('ot_session') || '{}');
            const currentRole = currentUser.role || 'Staff';

            const siteInputEl = document.getElementById('select-site');
            const siteInput = siteInputEl ? siteInputEl.value.trim() : '';
            const phaseSelect = phaseSelectEl ? phaseSelectEl.value.trim() : 'Phase 1';

            if (!siteInput) {
                alert('Please enter or select a site project name.');
                return;
            }

            const processedData = collectFormTableData();

            // === BACKEND / SUBMISSION-TIME VALIDATION ===
            const validationError = validateSubmissionData(processedData, currentRole);
            if (validationError) {
                alert(`Validation Error: ${validationError}`);
                return;
            }

            const todayDate = new Date().toISOString().split('T')[0];
            const resolvedPhase = phaseSelect.includes('1') ? 'Phase 1' : (phaseSelect.includes('2') ? 'Phase 2' : (phaseSelect || 'Phase 1'));
            
            const baseRecord = {
                id: 'sub_' + Date.now(),
                siteId: siteInput,
                projectLocation: processedData.project_location || processedData.projectLocation || 'Harare',
                mainContractor: processedData.main_contractor || processedData.mainContractor || 'Reegul Contractors',
                reportingWeek: processedData.reporting_week || processedData.reportingWeek || '1',
                reportingPeriod: processedData.reporting_period || processedData.reportingPeriod || '',
                phase: resolvedPhase,
                role: currentRole,
                submittedBy: currentUser.user || currentUser.name || currentRole,
                date: todayDate,
                data: processedData
            };

            const submissionRecord = Object.assign({
                id: 'sub_' + Date.now(),
                siteId: siteInput,
                projectLocation: processedData.project_location || processedData.projectLocation || 'Harare',
                mainContractor: processedData.main_contractor || processedData.mainContractor || 'Reegul Contractors',
                reportingWeek: processedData.reporting_week || processedData.reportingWeek || '1',
                reportingPeriod: processedData.reporting_period || processedData.reportingPeriod || '',
                phase: resolvedPhase,
                role: currentRole,
                submittedBy: currentUser.user || currentUser.name || currentRole,
                date: todayDate,
                data: processedData
            }, processedData); // Flattens all form inputs directly onto the root object!

            let allSubmissions = JSON.parse(localStorage.getItem('ot_submissions') || '[]');
            allSubmissions = allSubmissions.filter(s => 
                !(s.siteId === submissionRecord.siteId && 
                  s.phase === submissionRecord.phase && 
                  s.role === submissionRecord.role && 
                  s.date === submissionRecord.date)
            );

            allSubmissions.push(submissionRecord);
            localStorage.setItem('ot_submissions', JSON.stringify(allSubmissions));
            localStorage.removeItem(`ot_form_draft_${currentRole}`);

            alert('Success! Daily update recorded for the report.');
            e.target.reset();
            initStaffForm(currentRole);
        });
    }
});

function validateSubmissionData(data, role) {
    if (data.compliance_rate !== undefined && data.compliance_rate !== '') {
        const comp = parseFloat(data.compliance_rate);
        if (isNaN(comp) || comp < 0 || comp > 100) {
            return 'Safety Compliance Rate must be a number between 0 and 100.';
        }
    }

    if (data.lti !== undefined && data.lti !== '') {
        const lti = parseInt(data.lti, 10);
        if (isNaN(lti) || lti < 0) {
            return 'Lost Time Injuries (LTI) must be a non-negative integer.';
        }
    }

    if (role === 'Foreman') {
        if (data.overall_target !== undefined && data.overall_target !== '') {
            const target = parseFloat(data.overall_target);
            if (isNaN(target) || target < 0 || target > 100) {
                return 'Overall Target must be a percentage between 0 and 100.';
            }
        }
        if (data.overall_actual !== undefined && data.overall_actual !== '') {
            const actual = parseFloat(data.overall_actual);
            if (isNaN(actual) || actual < 0 || actual > 100) {
                return 'Overall Actual must be a percentage between 0 and 100.';
            }
        }
    }

    return null;
}

function initStaffForm(role) {
    const container = document.getElementById('role-specific-fields');
    const title = document.getElementById('staff-welcome-title');
    if (!container) return;

    container.innerHTML = '';
    if (title) title.textContent = `Daily Site Submission — ${role} Portal`;
    container.innerHTML = renderFormFieldsByRole(role);
}

window.addRow = function(tableId, colsConfig, existingValues = null) {
    const tbody = document.getElementById(tableId);
    if (!tbody) return;
    const tr = document.createElement('tr');
    const rowIndex = tbody.querySelectorAll('tr').length;
    const tableName = tableId.replace('tbody_', '');

    let inputsHtml = '';
    colsConfig.forEach((colKey, colIdx) => {
        const val = (existingValues && existingValues[colKey] !== undefined) ? existingValues[colKey] : '';
        const placeholders = ['Item / Category', 'Description / Activity', 'Status / Progress', 'Target', 'Amount'];
        inputsHtml += `<td><input type="text" name="table_${tableName}[${rowIndex}][${colKey}]" value="${escapeAttr(val)}" class="table-row-input" placeholder="${placeholders[colIdx] || 'Value'}" style="width:100%; padding:6px; box-sizing:border-box;" required></td>`;
    });
    inputsHtml += `<td><button type="button" onclick="this.closest('tr').remove()" style="background:#ef4444; color:#fff; border:none; padding:4px 8px; border-radius:4px; cursor:pointer;">X</button></td>`;
    
    tr.innerHTML = inputsHtml;
    tbody.appendChild(tr);
};

function escapeAttr(str) {
    if (!str) return '';
    return String(str).replace(/"/g, '&quot;');
}

function collectFormTableData() {
    const submissionForm = document.getElementById('submission-form');
    const formData = new FormData(submissionForm);
    const dataObj = {};

    for (let [key, value] of formData.entries()) {
        if (!key.startsWith('table_')) {
            const trimmedVal = value.trim();
            dataObj[key] = trimmedVal;

            const camelKey = key.replace(/_([a-z])/g, (g) => g[1].toUpperCase());
            dataObj[camelKey] = trimmedVal;
        }
    }

    const tableKeys = ['work_completed', 'wip', 'manpower', 'actual_progress', 'allocations'];
    tableKeys.forEach(key => {
        const tbody = document.getElementById(`tbody_${key}`);
        if (tbody) {
            const rows = tbody.querySelectorAll('tr');
            let structuredRows = [];
            let pipeLines = [];

            rows.forEach(row => {
                const inputs = row.querySelectorAll('input');
                let rowVals = [];
                let rowObj = {};
                inputs.forEach(input => {
                    const val = input.value.trim();
                    rowVals.push(val);
                    const match = input.name.match(/\[([a-z_]+)\]$/);
                    if (match) {
                        rowObj[match[1]] = val;
                    }
                });
                if (rowVals.some(v => v !== '')) {
                    structuredRows.push(rowObj);
                    pipeLines.push(rowVals.join(' | '));
                }
            });

            dataObj[key] = structuredRows;
            dataObj[`${key}_text`] = pipeLines.join('\n');
            
            const camelTableKey = key.replace(/_([a-z])/g, (g) => g[1].toUpperCase());
            dataObj[camelTableKey] = structuredRows;
        }
    });

    return dataObj;
}

function saveFormDraft() {
    const submissionForm = document.getElementById('submission-form');
    if (!submissionForm) return;

    const activeUser = JSON.parse(localStorage.getItem('ot_active_user') || localStorage.getItem('ot_session') || '{}');
    const role = activeUser.role || 'Staff';

    const processed = collectFormTableData();
    localStorage.setItem(`ot_form_draft_${role}`, JSON.stringify(processed));
}

function loadFormDraft(role) {
    const savedDraft = localStorage.getItem(`ot_form_draft_${role}`);
    if (!savedDraft) return;

    try {
        const draftData = JSON.parse(savedDraft);
        for (const [key, value] of Object.entries(draftData)) {
            if (Array.isArray(value)) continue; 
            const field = document.querySelector(`[name="${key}"]`);
            if (field) field.value = value;
        }

        const tableKeys = ['work_completed', 'wip', 'manpower', 'actual_progress', 'allocations'];
        tableKeys.forEach(key => {
            if (Array.isArray(draftData[key]) && draftData[key].length > 0) {
                const tbody = document.getElementById(`tbody_${key}`);
                if (tbody) {
                    tbody.innerHTML = ''; 
                    const colsConfig = getColsConfigForTable(key);
                    draftData[key].forEach(rowObj => {
                        window.addRow(tbody.id, colsConfig, rowObj);
                    });
                }
            }
        });
    } catch (err) {
        console.error('Error loading form draft:', err);
    }
}

function getColsConfigForTable(name) {
    switch(name) {
        case 'work_completed':
        case 'wip': return ['item', 'description', 'status'];
        case 'manpower': return ['category', 'quantity'];
        case 'allocations': return ['item', 'amount'];
        case 'actual_progress': return ['item', 'description', 'actual', 'target'];
        default: return ['item', 'description', 'status'];
    }
}

function renderTableField(name, label, cols, headers, colsConfig) {
    let ths = headers.map(h => `<th style="padding:6px;">${h}</th>`).join('');
    let defaultColsConfig = colsConfig || getColsConfigForTable(name);

    return `
        <div style="margin-bottom: 1.2rem; background:#f8fafc; padding:10px; border:1px solid #e2e8f0; border-radius:6px;">
            <label style="font-weight:600; display:block; margin-bottom:0.4rem; color:#1e3a8a;">${label}</label>
            <table style="width:100%; border-collapse:collapse; margin-bottom:0.5rem;" id="table_${name}">
                <thead>
                    <tr style="background:#e2e8f0; text-align:left; font-size:0.85rem;">
                        ${ths}
                        <th style="padding:6px; width:50px;">Action</th>
                    </tr>
                </thead>
                <tbody id="tbody_${name}"></tbody>
            </table>
            <button type="button" onclick="window.addRow('tbody_${name}', ${JSON.stringify(defaultColsConfig).replace(/"/g, '&quot;')})" style="background:#2563eb; color:#fff; border:none; padding:6px 12px; border-radius:4px; font-size:0.8rem; cursor:pointer;">+ Add Row</button>
        </div>
    `;
}

function renderFormFieldsByRole(role) {
    let html = '';
    let sectionNum = 1;

    html += `
        <div style="margin-bottom: 1.2rem; background:#eff6ff; padding:12px; border:1px solid #bfdbfe; border-radius:6px;">
            <label style="font-weight:600; display:block; margin-bottom:0.5rem; color:#1e3a8a;">Report Header Details</label>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 8px;">
                <div>
                    <label style="font-size:0.8rem; font-weight:500; display:block;">Project Location</label>
                    <input type="text" name="project_location" placeholder="e.g. Harare" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;" value="Harare" required>
                </div>
                <div>
                    <label style="font-size:0.8rem; font-weight:500; display:block;">Main Contractor</label>
                    <input type="text" name="main_contractor" placeholder="e.g. Reegul Contractors" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;" value="Reegul Contractors" required>
                </div>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <div>
                    <label style="font-size:0.8rem; font-weight:500; display:block;">Reporting Week</label>
                    <input type="text" name="reporting_week" placeholder="e.g. 15" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;" value="15" required>
                </div>
                <div>
                    <label style="font-size:0.8rem; font-weight:500; display:block;">Reporting Period</label>
                    <input type="text" name="reporting_period" placeholder="e.g. (2 Weeks) 24 July - 07 August 2026" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;" value="(2 Weeks) 24 July - 07 August 2026" required>
                </div>
            </div>
        </div>
    `;

    html += `<div style="margin-bottom: 1rem;"><label style="font-weight:600; display:block; margin-bottom:0.3rem;">${sectionNum++}. Overall Project Status Summary</label><textarea name="overall_status" rows="3" placeholder="Describe overall progress..." style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:4px;" required></textarea></div>`;

    if (role === 'Storeman') {
        html += `
            <div style="margin-bottom: 1rem;">
                <label style="font-weight:600; display:block; margin-bottom:0.3rem;">${sectionNum++}. Advance Payment Received ($)</label>
                <input type="number" step="0.01" name="advance_payment" placeholder="e.g. 5000.00" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:4px;" required>
            </div>
        `;
        html += renderTableField('allocations', `${sectionNum++}. Fund Allocations / Breakdown`, 2, ['Item / Purpose', 'Amount ($)'], ['item', 'amount']);
    }

    html += renderTableField('work_completed', `${sectionNum++}. Work Completed`, 3, ['Item', 'Description', 'Status']);
    html += renderTableField('wip', `${sectionNum++}. Work in Progress (WIP)`, 3, ['Item', 'Description', 'Progress']);
    html += renderTableField('manpower', `${sectionNum++}. Manpower on Site`, 2, ['Category', 'Quantity'], ['category', 'quantity']);

    html += `<div style="margin-bottom: 1rem;"><label style="font-weight:600; display:block; margin-bottom:0.3rem;">${sectionNum++}. Testing & Quality Control</label><textarea name="testing_qc" rows="2" placeholder="Testing details..." style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:4px;"></textarea></div>`;

    html += `
        <div style="margin-bottom: 1rem; background:#f8fafc; padding:10px; border:1px solid #e2e8f0; border-radius:6px;">
            <label style="font-weight:600; display:block; margin-bottom:0.5rem; color:#1e3a8a;">${sectionNum++}. Health, Safety & Environment (HSE)</label>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 8px;">
                <div>
                    <label style="font-size:0.8rem; font-weight:500; display:block;">Lost Time Injuries (LTI)</label>
                    <input type="number" name="lti" value="0" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;" required>
                </div>
                <div>
                    <label style="font-size:0.8rem; font-weight:500; display:block;">Safety Compliance Rate (%)</label>
                    <input type="number" name="compliance_rate" value="100" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;" required>
                </div>
            </div>
            <div>
                <label style="font-size:0.8rem; font-weight:500; display:block;">HSE Notes / Incidents</label>
                <textarea name="hse_notes" rows="2" placeholder="Safety notes..." style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;"></textarea>
            </div>
        </div>
    `;

    html += `<div style="margin-bottom: 1rem;"><label style="font-weight:600; display:block; margin-bottom:0.3rem;">${sectionNum++}. Challenges / Delays (one per line)</label><textarea name="challenges" rows="3" placeholder="Enter challenges..." style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:4px;"></textarea></div>`;
    html += `<div style="margin-bottom: 1rem;"><label style="font-weight:600; display:block; margin-bottom:0.3rem;">${sectionNum++}. Action Required from Main Contractor</label><textarea name="action_required" rows="3" placeholder="Required actions..." style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:4px;"></textarea></div>`;
    html += `<div style="margin-bottom: 1rem;"><label style="font-weight:600; display:block; margin-bottom:0.3rem;">${sectionNum++}. Planned Activities for Next Week</label><textarea name="planned_next_week" rows="3" placeholder="Planned work..." style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:4px;"></textarea></div>`;

    html += renderTableField('actual_progress', `${sectionNum++}. Actual Progress vs Target`, 4, ['Item', 'Description', 'Actual (%)', 'Target (%)'], ['item', 'description', 'actual', 'target']);

    if (role === 'Foreman') {
        html += `
            <div style="margin-bottom: 1rem; background:#f8fafc; padding:10px; border:1px solid #e2e8f0; border-radius:6px;">
                <label style="font-weight:600; display:block; margin-bottom:0.5rem; color:#1e3a8a;">${sectionNum++}. Overall Progress Summary (%)</label>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                    <div>
                        <label style="font-size:0.8rem; font-weight:500; display:block;">Overall Target (%)</label>
                        <input type="number" step="0.1" name="overall_target" placeholder="e.g. 75" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;" required>
                    </div>
                    <div>
                        <label style="font-size:0.8rem; font-weight:500; display:block;">Overall Actual (%)</label>
                        <input type="number" step="0.1" name="overall_actual" placeholder="e.g. 70" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:4px;" required>
                    </div>
                </div>
            </div>
        `;
    }

    return html;
}