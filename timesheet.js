// Timesheet Management System
class TimesheetManager {
    constructor() {
        this.currentWeek = new Date();
        this.currentUser = { role: 'user', name: 'User' }; // Will be loaded from API
        this.projects = [];
        this.timeEntries = [];
        this.selectedEntries = new Set();
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setCurrentWeek();
        this.loadUserInfo();
        this.loadProjects();
        this.loadTimesheetData();
    }

    setupEventListeners() {
        // Week navigation
        document.getElementById('prevWeek').addEventListener('click', () => this.navigateWeek(-1));
        document.getElementById('nextWeek').addEventListener('click', () => this.navigateWeek(1));
        
        // Data refresh
        document.getElementById('refreshData').addEventListener('click', () => this.loadTimesheetData());
        
        // Show inactive projects toggle
        document.getElementById('showInactive').addEventListener('change', (e) => {
            this.filterProjects(e.target.checked);
        });
        
        // Search and filters
        document.getElementById('searchFilter').addEventListener('input', 
            this.debounce(() => this.applyFilters(), 300));
        document.getElementById('projectFilter').addEventListener('change', () => this.applyFilters());
        document.getElementById('dayFilter').addEventListener('change', () => this.applyFilters());
        
        // Select all checkbox
        document.getElementById('selectAll').addEventListener('change', (e) => {
            this.toggleSelectAll(e.target.checked);
        });
        
        // Bulk edit and add entry buttons
        document.getElementById('bulkEditBtn').addEventListener('click', () => this.bulkEdit());
        document.getElementById('addEntryBtn').addEventListener('click', () => this.showAddEntryModal());
        
        // Entry form
        document.getElementById('entryForm').addEventListener('submit', (e) => this.saveEntry(e));
        document.getElementById('entryProject').addEventListener('change', (e) => this.loadTasksForProject(e.target.value));
    }

    // Week Management
    setCurrentWeek() {
        const weekStart = this.getWeekStart(this.currentWeek);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        
        document.getElementById('weekDisplay').textContent = 
            `Week of ${weekStart.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`;
        
        this.updateWeekStatus();
    }

    getWeekStart(date) {
        const d = new Date(date);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as start of week
        return new Date(d.setDate(diff));
    }

    updateWeekStatus() {
        const now = new Date();
        const currentWeekStart = this.getWeekStart(now);
        const selectedWeekStart = this.getWeekStart(this.currentWeek);
        
        const isCurrentWeek = currentWeekStart.getTime() === selectedWeekStart.getTime();
        const isPastWeek = selectedWeekStart < currentWeekStart;
        const canEdit = isCurrentWeek || this.currentUser.role === 'admin';
        
        const statusElement = document.getElementById('weekStatus');
        const noticeElement = document.getElementById('editRestrictionNotice');
        
        if (isCurrentWeek) {
            statusElement.textContent = 'Current Week - Editable';
            statusElement.className = 'text-sm text-green-400';
            noticeElement.classList.add('hidden');
        } else if (isPastWeek && !canEdit) {
            statusElement.textContent = 'Previous Week - Read Only';
            statusElement.className = 'text-sm text-red-400';
            noticeElement.classList.remove('hidden');
        } else if (!isPastWeek) {
            statusElement.textContent = 'Future Week';
            statusElement.className = 'text-sm text-blue-400';
            noticeElement.classList.add('hidden');
        } else {
            statusElement.textContent = 'Previous Week - Admin Access';
            statusElement.className = 'text-sm text-yellow-400';
            noticeElement.classList.add('hidden');
        }
        
        this.updateUIEditability(canEdit);
    }

    updateUIEditability(canEdit) {
        const editableElements = [
            'bulkEditBtn', 'addEntryBtn'
        ];
        
        editableElements.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                if (canEdit) {
                    element.classList.remove('edit-restricted');
                    element.disabled = false;
                } else {
                    element.classList.add('edit-restricted');
                    element.disabled = true;
                }
            }
        });
    }

    navigateWeek(direction) {
        const newDate = new Date(this.currentWeek);
        newDate.setDate(newDate.getDate() + (direction * 7));
        this.currentWeek = newDate;
        this.setCurrentWeek();
        this.loadTimesheetData();
    }

    // Data Loading
    async loadUserInfo() {
        try {
            // For now, simulate user data. In production, this would come from authentication
            this.currentUser = { 
                role: 'user', // or 'admin'
                name: 'Current User',
                id: '1'
            };
            
            document.getElementById('userRole').textContent = 
                this.currentUser.role === 'admin' ? 'Admin' : 'User';
            document.getElementById('userRole').className = 
                `px-3 py-1 ${this.currentUser.role === 'admin' ? 'bg-purple-600' : 'bg-blue-600'} text-white rounded-full text-sm`;
        } catch (error) {
            this.showMessage('Failed to load user information', 'error');
        }
    }

    async loadProjects() {
        try {
            const response = await fetch('/projects');
            if (!response.ok) throw new Error('Failed to load projects');
            
            this.projects = await response.json();
            this.populateProjectFilters();
            this.populateProjectSelect();
        } catch (error) {
            console.error('Error loading projects:', error);
            this.showMessage('Failed to load projects', 'error');
        }
    }

    populateProjectFilters() {
        const projectFilter = document.getElementById('projectFilter');
        projectFilter.innerHTML = '<option value="">All Projects</option>';
        
        this.projects.forEach(project => {
            if (project.is_active || document.getElementById('showInactive').checked) {
                const option = document.createElement('option');
                option.value = project.id;
                option.textContent = project.name;
                projectFilter.appendChild(option);
            }
        });
    }

    populateProjectSelect() {
        const projectSelect = document.getElementById('entryProject');
        projectSelect.innerHTML = '<option value="">Select a project...</option>';
        
        this.projects.forEach(project => {
            if (project.is_active || document.getElementById('showInactive').checked) {
                const option = document.createElement('option');
                option.value = project.id;
                option.textContent = project.name;
                option.dataset.status = project.is_active ? 'active' : 'inactive';
                projectSelect.appendChild(option);
            }
        });
    }

    async loadTasksForProject(projectId) {
        const taskSelect = document.getElementById('entryTask');
        taskSelect.innerHTML = '<option value="">Select a task...</option>';
        
        if (!projectId) return;
        
        try {
            // In a real implementation, you'd fetch tasks for the specific project
            // For now, we'll use common task types
            const commonTasks = [
                { id: '1', name: 'Development - AI' },
                { id: '2', name: 'Development - Backend' },
                { id: '3', name: 'Development - Frontend' },
                { id: '4', name: 'Planning' },
                { id: '5', name: 'Meetings' },
                { id: '6', name: 'Testing' },
                { id: '7', name: 'Documentation' }
            ];
            
            commonTasks.forEach(task => {
                const option = document.createElement('option');
                option.value = task.id;
                option.textContent = task.name;
                taskSelect.appendChild(option);
            });
        } catch (error) {
            console.error('Error loading tasks:', error);
            this.showMessage('Failed to load tasks', 'error');
        }
    }

    async loadTimesheetData() {
        this.showLoadingState();
        
        try {
            const weekStart = this.getWeekStart(this.currentWeek);
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekEnd.getDate() + 6);
            
            const startDate = weekStart.toISOString().split('T')[0];
            const endDate = weekEnd.toISOString().split('T')[0];
            
            const response = await fetch(`/timesheet?start_date=${startDate}&end_date=${endDate}`);
            if (!response.ok) throw new Error('Failed to load timesheet data');
            
            this.timeEntries = await response.json();
            this.renderTimesheetTable();
            this.updateTotalHours();
            
        } catch (error) {
            console.error('Error loading timesheet:', error);
            this.showErrorState('Failed to load timesheet data. Please check your connection and try again.');
        }
    }

    showLoadingState() {
        document.getElementById('loadingState').classList.remove('hidden');
        document.getElementById('errorState').classList.add('hidden');
        document.getElementById('timesheetTable').classList.add('hidden');
    }

    showErrorState(message) {
        document.getElementById('loadingState').classList.add('hidden');
        document.getElementById('errorState').classList.remove('hidden');
        document.getElementById('timesheetTable').classList.add('hidden');
        document.getElementById('errorMessage').textContent = message;
    }

    renderTimesheetTable() {
        document.getElementById('loadingState').classList.add('hidden');
        document.getElementById('errorState').classList.add('hidden');
        document.getElementById('timesheetTable').classList.remove('hidden');
        
        const tbody = document.getElementById('timesheetBody');
        
        if (this.timeEntries.length === 0) {
            document.getElementById('emptyState').classList.remove('hidden');
            tbody.innerHTML = '';
            return;
        }
        
        document.getElementById('emptyState').classList.add('hidden');
        
        tbody.innerHTML = this.timeEntries.map(entry => this.renderTimeEntryRow(entry)).join('');
        this.applyFilters();
    }

    renderTimeEntryRow(entry) {
        const project = this.projects.find(p => p.id.toString() === entry.project.id.toString()) || entry.project;
        const statusIcon = project.is_active ? 
            '<span class="status-active">✅</span>' : 
            '<span class="status-inactive">❌</span>';
        
        const canEdit = this.canEditEntry(entry);
        const rowClass = canEdit ? '' : 'edit-restricted';
        
        return `
            <tr class="border-b border-dark-border hover:bg-gray-800 ${rowClass}" data-entry-id="${entry.id}">
                <td class="py-3 px-4">
                    <input type="checkbox" class="entry-checkbox rounded" ${canEdit ? '' : 'disabled'} 
                           data-entry-id="${entry.id}">
                </td>
                <td class="py-3 px-4">
                    ${new Date(entry.spent_date).toLocaleDateString('en-US', { 
                        weekday: 'short', 
                        month: 'short', 
                        day: 'numeric' 
                    })}
                </td>
                <td class="py-3 px-4">
                    <div class="flex items-center gap-2">
                        ${statusIcon}
                        <span>${project.name}</span>
                    </div>
                </td>
                <td class="py-3 px-4">${entry.task.name}</td>
                <td class="py-3 px-4 font-mono">${entry.hours}h</td>
                <td class="py-3 px-4">
                    <div class="max-w-xs truncate" title="${entry.notes || ''}">
                        ${entry.notes || '<span class="text-gray-500">No notes</span>'}
                    </div>
                </td>
                <td class="py-3 px-4">
                    <div class="flex items-center gap-2">
                        <button onclick="timesheetManager.editEntry('${entry.id}')" 
                                class="text-blue-400 hover:text-blue-300 ${canEdit ? '' : 'hidden'}"
                                title="Edit entry">
                            ✏️
                        </button>
                        <button onclick="timesheetManager.deleteEntry('${entry.id}')" 
                                class="text-red-400 hover:text-red-300 ${canEdit ? '' : 'hidden'}"
                                title="Delete entry">
                            🗑️
                        </button>
                        ${!canEdit ? '<span class="text-gray-500 text-sm">Read-only</span>' : ''}
                    </div>
                </td>
            </tr>
        `;
    }

    canEditEntry(entry) {
        const entryDate = new Date(entry.spent_date);
        const now = new Date();
        const currentWeekStart = this.getWeekStart(now);
        const entryWeekStart = this.getWeekStart(entryDate);
        
        const isCurrentWeek = currentWeekStart.getTime() === entryWeekStart.getTime();
        return isCurrentWeek || this.currentUser.role === 'admin';
    }

    // Filtering and Search
    applyFilters() {
        const searchTerm = document.getElementById('searchFilter').value.toLowerCase();
        const projectFilter = document.getElementById('projectFilter').value;
        const dayFilter = document.getElementById('dayFilter').value;
        
        const rows = document.querySelectorAll('#timesheetBody tr');
        
        rows.forEach(row => {
            const entryId = row.dataset.entryId;
            const entry = this.timeEntries.find(e => e.id.toString() === entryId);
            
            if (!entry) return;
            
            let visible = true;
            
            // Search filter
            if (searchTerm) {
                const searchableText = [
                    entry.project.name,
                    entry.task.name,
                    entry.notes || ''
                ].join(' ').toLowerCase();
                
                visible = visible && searchableText.includes(searchTerm);
            }
            
            // Project filter
            if (projectFilter) {
                visible = visible && entry.project.id.toString() === projectFilter;
            }
            
            // Day filter
            if (dayFilter) {
                const entryDay = new Date(entry.spent_date).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
                visible = visible && entryDay === dayFilter;
            }
            
            row.style.display = visible ? '' : 'none';
        });
    }

    filterProjects(showInactive) {
        this.populateProjectFilters();
        this.populateProjectSelect();
    }

    // Selection Management
    toggleSelectAll(checked) {
        const checkboxes = document.querySelectorAll('.entry-checkbox:not([disabled])');
        checkboxes.forEach(checkbox => {
            checkbox.checked = checked;
            if (checked) {
                this.selectedEntries.add(checkbox.dataset.entryId);
            } else {
                this.selectedEntries.delete(checkbox.dataset.entryId);
            }
        });
        this.updateBulkEditButton();
    }

    updateBulkEditButton() {
        const bulkEditBtn = document.getElementById('bulkEditBtn');
        const selectedCount = this.selectedEntries.size;
        
        if (selectedCount > 0) {
            bulkEditBtn.textContent = `✏️ Bulk Edit (${selectedCount})`;
            bulkEditBtn.classList.remove('bg-green-600', 'hover:bg-green-700');
            bulkEditBtn.classList.add('bg-orange-600', 'hover:bg-orange-700');
        } else {
            bulkEditBtn.textContent = '✏️ Bulk Edit';
            bulkEditBtn.classList.remove('bg-orange-600', 'hover:bg-orange-700');
            bulkEditBtn.classList.add('bg-green-600', 'hover:bg-green-700');
        }
    }

    // Entry Management
    showAddEntryModal() {
        document.getElementById('modalTitle').textContent = 'Add Time Entry';
        document.getElementById('saveEntryBtn').textContent = 'Save Entry';
        document.getElementById('entryForm').reset();
        
        // Set default date to today
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('entryDate').value = today;
        
        document.getElementById('entryModal').classList.remove('hidden');
    }

    closeEntryModal() {
        document.getElementById('entryModal').classList.add('hidden');
    }

    async saveEntry(event) {
        event.preventDefault();
        
        const formData = new FormData(event.target);
        const entryData = {
            project_id: document.getElementById('entryProject').value,
            task_id: document.getElementById('entryTask').value,
            spent_date: document.getElementById('entryDate').value,
            hours: parseFloat(document.getElementById('entryHours').value),
            notes: document.getElementById('entryNotes').value
        };
        
        try {
            const response = await fetch('/timesheet', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(entryData)
            });
            
            if (!response.ok) throw new Error('Failed to save entry');
            
            this.showMessage('Time entry saved successfully', 'success');
            this.closeEntryModal();
            this.loadTimesheetData();
            
        } catch (error) {
            console.error('Error saving entry:', error);
            this.showMessage('Failed to save time entry', 'error');
        }
    }

    async editEntry(entryId) {
        const entry = this.timeEntries.find(e => e.id.toString() === entryId);
        if (!entry) return;
        
        if (!this.canEditEntry(entry)) {
            this.showMessage('You cannot edit this entry. It\'s from a previous week.', 'error');
            return;
        }
        
        // Populate modal with entry data
        document.getElementById('modalTitle').textContent = 'Edit Time Entry';
        document.getElementById('saveEntryBtn').textContent = 'Update Entry';
        document.getElementById('entryDate').value = entry.spent_date;
        document.getElementById('entryProject').value = entry.project.id;
        document.getElementById('entryHours').value = entry.hours;
        document.getElementById('entryNotes').value = entry.notes || '';
        
        // Load tasks for the project and select the current task
        await this.loadTasksForProject(entry.project.id);
        document.getElementById('entryTask').value = entry.task.id;
        
        document.getElementById('entryModal').classList.remove('hidden');
    }

    async deleteEntry(entryId) {
        const entry = this.timeEntries.find(e => e.id.toString() === entryId);
        if (!entry) return;
        
        if (!this.canEditEntry(entry)) {
            this.showMessage('You cannot delete this entry. It\'s from a previous week.', 'error');
            return;
        }
        
        if (!confirm('Are you sure you want to delete this time entry?')) return;
        
        try {
            const response = await fetch(`/timesheet/${entryId}`, {
                method: 'DELETE'
            });
            
            if (!response.ok) throw new Error('Failed to delete entry');
            
            this.showMessage('Time entry deleted successfully', 'success');
            this.loadTimesheetData();
            
        } catch (error) {
            console.error('Error deleting entry:', error);
            this.showMessage('Failed to delete time entry', 'error');
        }
    }

    bulkEdit() {
        if (this.selectedEntries.size === 0) {
            this.showMessage('Please select entries to edit', 'warning');
            return;
        }
        
        // For now, just show a message. In a full implementation, 
        // this would open a bulk edit modal
        this.showMessage(`Bulk edit feature coming soon! Selected ${this.selectedEntries.size} entries.`, 'info');
    }

    // Utility Functions
    updateTotalHours() {
        const total = this.timeEntries.reduce((sum, entry) => sum + parseFloat(entry.hours), 0);
        document.getElementById('totalHours').innerHTML = 
            `Total: <span class="text-green-400">${total.toFixed(1)}h</span>`;
    }

    showMessage(message, type = 'info') {
        const messageContainer = document.getElementById('messageContainer');
        const messageEl = document.createElement('div');
        
        const colors = {
            success: 'bg-green-600 border-green-500',
            error: 'bg-red-600 border-red-500',
            warning: 'bg-yellow-600 border-yellow-500',
            info: 'bg-blue-600 border-blue-500'
        };
        
        messageEl.className = `p-4 rounded-lg border ${colors[type]} text-white shadow-lg`;
        messageEl.innerHTML = `
            <div class="flex items-center justify-between">
                <span>${message}</span>
                <button onclick="this.parentElement.parentElement.remove()" class="ml-4 text-white hover:text-gray-200">
                    ✕
                </button>
            </div>
        `;
        
        messageContainer.appendChild(messageEl);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (messageEl.parentNode) {
                messageEl.remove();
            }
        }, 5000);
    }

    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
}

// Initialize the timesheet manager when the page loads
let timesheetManager;
document.addEventListener('DOMContentLoaded', () => {
    timesheetManager = new TimesheetManager();
});

// Event delegation for dynamically created checkboxes
document.addEventListener('change', (e) => {
    if (e.target.classList.contains('entry-checkbox')) {
        const entryId = e.target.dataset.entryId;
        if (e.target.checked) {
            timesheetManager.selectedEntries.add(entryId);
        } else {
            timesheetManager.selectedEntries.delete(entryId);
        }
        timesheetManager.updateBulkEditButton();
    }
});

// Close modal when clicking outside
document.addEventListener('click', (e) => {
    if (e.target.id === 'entryModal') {
        timesheetManager.closeEntryModal();
    }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        timesheetManager.closeEntryModal();
    }
    
    if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
            case 'n':
                e.preventDefault();
                timesheetManager.showAddEntryModal();
                break;
            case 'r':
                e.preventDefault();
                timesheetManager.loadTimesheetData();
                break;
        }
    }
});
