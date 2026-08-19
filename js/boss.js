// js/boss.js

function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function initBossDashboard() {
    const generateBtn = document.getElementById('generate-report-btn');
    const exportBtn = document.getElementById('export-pdf-btn');
    const editToggleBtn = document.getElementById('btn-toggle-edit');

    updateBossSiteDropdown();

    if (generateBtn) {
        generateBtn.addEventListener('click', () => {
            compileAndPreviewReport();
        });
    }

    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            window.print();
        });
    }

    if (editToggleBtn) {
        editToggleBtn.addEventListener('click', () => {
            enableReportEditing('report-output-container');
        });
    }
}

function updateBossSiteDropdown() {
    const siteDropdown = document.getElementById('boss-filter-site');
    if (!siteDropdown) return;

    const previousValue = siteDropdown.value;
    const allSubmissions = JSON.parse(localStorage.getItem('ot_submissions') || '[]');
    const uniqueSites = [...new Set(allSubmissions.map(s => s.siteId).filter(Boolean))];

    if (uniqueSites.length > 0) {
        siteDropdown.innerHTML = uniqueSites.map(site => `<option value="${escapeHTML(site)}">${escapeHTML(site)}</option>`).join('');

        if (previousValue && uniqueSites.includes(previousValue)) {
            siteDropdown.value = previousValue;
        }
    } else {
        siteDropdown.innerHTML = '<option value="">No sites submitted yet</option>';
    }
}

function renderRows(textOrArray, colsCount) {
    let rows = [];
    
    if (Array.isArray(textOrArray)) {
        rows = textOrArray.map(r => {
            if (typeof r === 'object' && r !== null) {
                return Object.values(r).join(' | ');
            }
            return String(r);
        });
    } else if (typeof textOrArray === 'string' && textOrArray.trim()) {
        rows = textOrArray.split('\n').filter(l => l.trim());
    }

    if (rows.length === 0) {
        return `<tr><td colspan="${colsCount + 1}" style="padding: 4px 6px; color: #64748b;">N/A</td></tr>`;
    }

    return rows.map((line, idx) => {
        let cols = line.includes('|') ? line.split('|').map(s => s.trim()) : [line];
        let tds = `<td style="padding: 4px 6px; border-bottom: 1px solid #e2e8f0; font-weight: 500;">${idx + 1}</td>`;

        for (let i = 0; i < colsCount; i++) {
            let val = cols[i] !== undefined ? escapeHTML(cols[i]) : '';
            tds += `<td style="padding: 4px 6px; border-bottom: 1px solid #e2e8f0;" class="editable-cell">${val}</td>`;
        }
        return `<tr>${tds}</tr>`;
    }).join('');
}

function renderBullets(text) {
    if (!text || !String(text).trim()) return `<div style="color:#334155; font-size:0.73rem; margin-bottom:0.3rem;" class="editable-content">N/A</div>`;
    const items = String(text).split('\n').filter(l => l.trim());
    return `<ul style="margin: 0.1rem 0 0.3rem 1.1rem; padding: 0; color:#334155; font-size:0.73rem;" class="editable-content">${items.map(i => `<li>${escapeHTML(i.trim())}</li>`).join('')}</ul>`;
}

function renderText(text) {
    return (text && String(text).trim()) ? escapeHTML(text) : 'N/A';
}

function computeVariance(targetStr, actualStr) {
    const target = parseFloat(targetStr);
    const actual = parseFloat(actualStr);
    if (isNaN(target) || isNaN(actual)) {
        return { target: escapeHTML(targetStr) || 'N/A', actual: escapeHTML(actualStr) || 'N/A', variance: 'N/A' };
    }
    const diff = Math.round((actual - target) * 100) / 100;
    const label = diff > 0 ? 'ahead' : (diff < 0 ? 'behind' : 'on target');
    const sign = diff > 0 ? '+' : '';
    const varianceText = diff === 0 ? `0% (${label})` : `${sign}${diff}% (${label})`;
    return { target: `${target}%`, actual: `${actual}%`, variance: varianceText };
}

function renderFundUtilisation(storemanData) {
    const advance = parseFloat(storemanData.advance_payment) || 0;
    const allocInput = storemanData.allocations_text || storemanData.allocations || '';
    let rows = [];
    
    if (Array.isArray(allocInput)) {
        rows = allocInput.map(r => `${r.item || r[0] || ''} | ${r.amount || r[1] || ''}`);
    } else if (typeof allocInput === 'string') {
        rows = allocInput.split('\n').filter(l => l.trim());
    }

    let total = 0;
    const rowsHtml = rows.map(line => {
        const parts = line.includes('|') ? line.split('|').map(s => s.trim()) : [line, '0'];
        const item = escapeHTML(parts[0] || 'N/A');
        const amt = parseFloat(parts[1]) || 0;
        total += amt;
        return `<div style="display:flex; justify-content: space-between; max-width: 320px;"><span class="editable-content">${item}</span><span class="editable-content">${escapeHTML(amt.toLocaleString(undefined, {minimumFractionDigits: 2}))}</span></div>`;
    }).join('');

    return `
        <div style="font-size: 0.73rem; margin-top: 0.1rem; margin-bottom: 0.3rem; color: #334155;">
            <div style="display:flex; justify-content: space-between; max-width: 320px; font-weight: 600;">
                <span>Advance Payment</span><span class="editable-content">${escapeHTML(advance.toLocaleString(undefined, {minimumFractionDigits: 2}))}</span>
            </div>
            <div style="margin-top: 0.2rem; font-weight: 600;">Money Allocated to</div>
            ${rowsHtml || '<div class="editable-content">N/A</div>'}
            <div style="display:flex; justify-content: space-between; max-width: 320px; font-weight: 700; border-top: 1px solid #cbd5e1; margin-top: 0.15rem; padding-top: 0.1rem;">
                <span>Total</span><span>${escapeHTML(total.toLocaleString(undefined, {minimumFractionDigits: 2}))}</span>
            </div>
        </div>
    `;
}

function renderPhase(phaseLabel, foreman, she, storeman, includeFundUtilisation) {
    let n = 1;
    let html = `<div style="font-weight: bold; font-size: 0.8rem; text-decoration: underline; margin-top: 0.5rem; margin-bottom: 0.2rem; color: #1e3a8a;">${escapeHTML(phaseLabel)}</div>`;

    // 1. Overall Status
    html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. OVERALL PROJECT STATUS</div>`;
    html += `<div class="editable-content" style="font-size: 0.73rem; margin-top: 0.05rem; margin-bottom: 0.3rem; line-height: 1.35; color: #334155;">${renderText(foreman.overall_status || she.overall_status || storeman.overall_status)}</div>`;

    // 2. Fund Utilisation (Storeman)
    if (includeFundUtilisation) {
        html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. FUND UTILISATION</div>`;
        html += renderFundUtilisation(storeman);
    }

    // 3. Work Completed
    const wcData = foreman.work_completed_text || foreman.work_completed || she.work_completed_text || she.work_completed || storeman.work_completed_text || storeman.work_completed || '';
    html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. WORK COMPLETED</div>`;
    html += `
        <table style="width:100%; border-collapse:collapse; margin-bottom:0.3rem; font-size:0.73rem;">
            <thead><tr style="background:#f1f5f9;"><th style="padding:4px; text-align:left; width:25px;">#</th><th style="padding:4px; text-align:left;">Item</th><th style="padding:4px; text-align:left;">Description</th><th style="padding:4px; text-align:left;">Status</th></tr></thead>
            <tbody>${renderRows(wcData, 3)}</tbody>
        </table>
    `;

    // 4. Work in Progress
    const wipData = foreman.wip_text || foreman.wip || she.wip_text || she.wip || storeman.wip_text || storeman.wip || '';
    html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. WORK IN PROGRESS (WIP)</div>`;
    html += `
        <table style="width:100%; border-collapse:collapse; margin-bottom:0.3rem; font-size:0.73rem;">
            <thead><tr style="background:#f1f5f9;"><th style="padding:4px; text-align:left; width:25px;">#</th><th style="padding:4px; text-align:left;">Item</th><th style="padding:4px; text-align:left;">Description</th><th style="padding:4px; text-align:left;">Progress</th></tr></thead>
            <tbody>${renderRows(wipData, 3)}</tbody>
        </table>
    `;

    // 5. Manpower on Site
    const mpData = foreman.manpower_text || foreman.manpower || she.manpower_text || she.manpower || '';
    html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. MANPOWER ON SITE</div>`;
    html += `
        <table style="width:100%; border-collapse:collapse; margin-bottom:0.3rem; font-size:0.73rem;">
            <thead><tr style="background:#f1f5f9;"><th style="padding:4px; text-align:left; width:25px;">#</th><th style="padding:4px; text-align:left;">Category</th><th style="padding:4px; text-align:left;">Quantity</th></tr></thead>
            <tbody>${renderRows(mpData, 2)}</tbody>
        </table>
    `;

    // 6. Testing & QC
    html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. TESTING & QUALITY CONTROL</div>`;
    html += `<div class="editable-content" style="font-size: 0.73rem; margin-top: 0.05rem; margin-bottom: 0.3rem; color: #334155;">${renderText(foreman.testing_qc)}</div>`;

    // 7. Health, Safety & Environment (HSE)
    html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. HEALTH, SAFETY & ENVIRONMENT (HSE)</div>`;
    const lti = foreman.lti || she.lti || '0';
    const comp = foreman.compliance_rate || she.compliance_rate || '100';
    const hseNotes = foreman.hse_notes || she.hse_notes || '';
    html += `
        <div style="font-size: 0.73rem; margin-bottom: 0.3rem; color: #334155;">
            <div><strong>Lost Time Injuries (LTI):</strong> <span class="editable-content">${escapeHTML(lti)}</span></div>
            <div><strong>Safety Compliance Rate:</strong> <span class="editable-content">${escapeHTML(comp)}%</span></div>
            <div><strong>Notes:</strong> <span class="editable-content">${renderText(hseNotes)}</span></div>
        </div>
    `;

    // 8. Challenges / Delays
    html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. CHALLENGES / DELAYS</div>`;
    html += renderBullets(foreman.challenges || she.challenges || storeman.challenges);

    // 9. Action Required
    html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. ACTION REQUIRED FROM MAIN CONTRACTOR</div>`;
    html += renderBullets(foreman.action_required || she.action_required);

    // 10. Planned Activities
    html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. PLANNED ACTIVITIES FOR NEXT WEEK</div>`;
    html += renderBullets(foreman.planned_next_week || she.planned_next_week || storeman.planned_next_week);

    // 11. Actual Progress vs Target
    const apData = foreman.actual_progress_text || foreman.actual_progress || storeman.actual_progress_text || storeman.actual_progress || '';
    html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. ACTUAL PROGRESS vs TARGET</div>`;
    html += `
        <table style="width:100%; border-collapse:collapse; margin-bottom:0.3rem; font-size:0.73rem;">
            <thead><tr style="background:#f1f5f9;"><th style="padding:4px; text-align:left; width:25px;">#</th><th style="padding:4px; text-align:left;">Item</th><th style="padding:4px; text-align:left;">Description</th><th style="padding:4px; text-align:left;">Actual</th><th style="padding:4px; text-align:left;">Target</th></tr></thead>
            <tbody>${renderRows(apData, 4)}</tbody>
        </table>
    `;

    // 12. Overall Target Summary
    html += `<div style="font-weight: bold; font-size: 0.75rem; margin-top: 0.2rem; color: #0f172a;">${n++}. OVERALL PROGRESS TARGET SUMMARY</div>`;
    const variance = computeVariance(foreman.overall_target || '0', foreman.overall_actual || '0');
    html += `
        <div style="font-size: 0.73rem; margin-bottom: 0.4rem; color: #334155;">
            <div>Target: <span class="editable-content">${variance.target}</span> | Actual: <span class="editable-content">${variance.actual}</span> | Variance: <span class="editable-content">${variance.variance}</span></div>
        </div>
    `;

    return html;
}

function renderLetterhead() {
    return `
        <div style="margin-bottom: 14px;">
            <img src="images/WhatsApp Image 2026-08-08 at 17.23.57.jpeg" alt="One Touch Letterhead" style="width: 100%; display: block;">
        </div>
    `;
}

function compileAndPreviewReport() {
    const siteSelect = document.getElementById('boss-filter-site');
    const dateInput = document.getElementById('boss-filter-date');
    const previewCard = document.getElementById('report-preview-card');
    const outputContainer = document.getElementById('report-output-container');

    if (!outputContainer) {
        alert('Error: #report-output-container element missing from HTML!');
        return;
    }

    const allSubmissions = JSON.parse(localStorage.getItem('ot_submissions') || '[]');
    if (allSubmissions.length === 0) {
        alert('No submissions found in localStorage yet. Please submit a daily update form first!');
        return;
    }

    const selectedSite = (siteSelect && siteSelect.value) ? siteSelect.value : allSubmissions[0].siteId;
    const selectedDate = (dateInput && dateInput.value) ? dateInput.value : new Date().toISOString().split('T')[0];

    const siteSubmissions = allSubmissions.filter(s => s.siteId === selectedSite);

    let dynamicLocation = 'Harare';
    let dynamicContractor = 'Reegul Contractors';
    let dynamicWeek = '15';
    let dynamicPeriod = '(2 Weeks) 24 July - 07 August 2026';

    siteSubmissions.forEach(s => {
        if (s.projectLocation) dynamicLocation = s.projectLocation;
        else if (s.data && s.data.project_location) dynamicLocation = s.data.project_location;

        if (s.mainContractor) dynamicContractor = s.mainContractor;
        else if (s.data && s.data.main_contractor) dynamicContractor = s.data.main_contractor;

        if (s.reportingWeek) dynamicWeek = s.reportingWeek;
        else if (s.data && s.data.reporting_week) dynamicWeek = s.data.reporting_week;

        if (s.reportingPeriod) dynamicPeriod = s.reportingPeriod;
        else if (s.data && s.data.reporting_period) dynamicPeriod = s.data.reporting_period;
    });

    const phasesData = {
        'Phase 1': { Foreman: {}, SHE: {}, Storeman: {} },
        'Phase 2': { Foreman: {}, SHE: {}, Storeman: {} }
    };

    siteSubmissions.forEach(sub => {
        let phaseKey = 'Phase 1';
        if (sub.phase && (sub.phase.includes('2') || sub.phase.toLowerCase() === 'phase 2')) {
            phaseKey = 'Phase 2';
        }
        
        let roleKey = sub.role || 'Foreman';
        if (roleKey.toLowerCase().includes('she')) roleKey = 'SHE'; 
        if (roleKey.toLowerCase().includes('storeman')) roleKey = 'Storeman';
        if (roleKey.toLowerCase().includes('foreman')) roleKey = 'Foreman';

        if (phasesData[phaseKey]) {
            phasesData[phaseKey][roleKey] = sub.data || {};
        }
    });

    let reportHTML = `
        <div style="font-family: Arial, sans-serif; color: #0f172a; padding: 1rem;">
            ${renderLetterhead()}

            <div style="margin-bottom: 1rem; font-size: 0.78rem; line-height: 1.5; color: #0f172a;">
                <div style="font-weight: bold; font-size: 0.85rem; text-decoration: underline; margin-bottom: 6px; color: #1e3a8a;">WEEKLY ELECTRICAL PROGRESS REPORT</div>
                <div><strong>Project Name:</strong> <span class="editable-content">${escapeHTML(selectedSite)}</span></div>
                <div><strong>Project Location:</strong> <span class="editable-content">${escapeHTML(dynamicLocation)}</span></div>
                <div><strong>Main Contractor:</strong> <span class="editable-content">${escapeHTML(dynamicContractor)}</span></div>
                <div><strong>Electrical Contractor:</strong> One Touch Electrical Services</div>
                <div><strong>Reporting Week:</strong> <span class="editable-content">${escapeHTML(dynamicWeek)}</span></div>
                <div><strong>Reporting Period:</strong> <span class="editable-content">${escapeHTML(dynamicPeriod)}</span></div>
                <div><strong>Prepared By:</strong> <span class="editable-content">P. Mdadada</span></div>
                <div><strong>Date:</strong> <span class="editable-content">${escapeHTML(selectedDate)}</span></div>
            </div>
    `;

    reportHTML += renderPhase('PHASE 1 PROGRESS', phasesData['Phase 1'].Foreman, phasesData['Phase 1'].SHE, phasesData['Phase 1'].Storeman, true);
    reportHTML += renderPhase('PHASE 2 PROGRESS', phasesData['Phase 2'].Foreman, phasesData['Phase 2'].SHE, phasesData['Phase 2'].Storeman, false);

    reportHTML += `</div>`;

    outputContainer.innerHTML = reportHTML;
    if (previewCard) previewCard.classList.remove('hidden');
}

function enableReportEditing(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const editables = container.querySelectorAll('.editable-content, .editable-cell');
    const isEditing = container.dataset.editing === 'true';

    editables.forEach(el => {
        if (!isEditing) {
            el.setAttribute('contenteditable', 'true');
            el.style.outline = '1px dashed #2563eb';
            el.style.background = '#eff6ff';
        } else {
            el.removeAttribute('contenteditable');
            el.style.outline = 'none';
            el.style.background = 'transparent';
        }
    });

    container.dataset.editing = isEditing ? 'false' : 'true';
    const toggleBtn = document.getElementById('btn-toggle-edit');
    if (toggleBtn) {
        toggleBtn.textContent = isEditing ? '✏️ Edit Report Content' : '💾 Lock Edits';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initBossDashboard();
});