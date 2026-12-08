(() => {
  const administratorId = Number(localStorage.getItem('bubamedPersonId'));
  const roleCode = Number(localStorage.getItem('bubamedRoleCode'));
  const appShell = document.querySelector('.app-shell');
  const accessDenied = document.getElementById('adminAccessDenied');
  const tableBody = document.getElementById('peopleTableBody');
  const peopleCount = document.getElementById('peopleCount');
  const message = document.getElementById('adminPeopleMessage');
  const isAdministrator = Number.isSafeInteger(administratorId) &&
    administratorId > 0 && roleCode >= 199;

  if (!isAdministrator) {
    accessDenied.hidden = false;
    return;
  }
  appShell.style.display = '';

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.classList.toggle('is-error', isError);
  }

  function makeCell(text) {
    const cell = document.createElement('td');
    cell.textContent = text || '—';
    return cell;
  }

  function renderPeople(people, roles) {
    tableBody.replaceChildren();
    peopleCount.textContent = `${people.length} ${people.length === 1 ? 'person' : 'people'}`;

    if (people.length === 0) {
      const row = document.createElement('tr');
      const cell = makeCell('No people found.');
      cell.colSpan = 4;
      row.appendChild(cell);
      tableBody.appendChild(row);
      return;
    }

    people.forEach((person) => {
      const personId = Number(person.PersonID);
      let assignedRoleCode = String(person.RoleCode);
      const isCurrentAdministrator = personId === administratorId;
      const row = document.createElement('tr');
      row.append(makeCell(person.Name), makeCell(person.Email));

      const roleCell = document.createElement('td');
      const roleSelect = document.createElement('select');
      roleSelect.setAttribute('aria-label', `Role for ${person.Name || person.Email || personId}`);

      if (!roles.some((role) => String(role.RoleCode) === assignedRoleCode)) {
        const unknownRole = document.createElement('option');
        unknownRole.value = assignedRoleCode;
        unknownRole.textContent = person.RoleName || `Other role (${assignedRoleCode})`;
        unknownRole.selected = true;
        roleSelect.appendChild(unknownRole);
      }

      roles.forEach((role) => {
        const option = document.createElement('option');
        option.value = String(role.RoleCode);
        option.textContent = role.RoleName;
        roleSelect.appendChild(option);
      });
      roleSelect.value = assignedRoleCode;
      roleSelect.disabled = isCurrentAdministrator;

      const protectedNote = document.createElement('span');
      protectedNote.className = 'role-protected';
      protectedNote.textContent = 'Your administrator role is protected.';
      protectedNote.hidden = !isCurrentAdministrator;
      roleCell.append(roleSelect, protectedNote);

      const actionCell = document.createElement('td');
      const saveButton = document.createElement('button');
      saveButton.className = 'role-save-button';
      saveButton.type = 'button';
      saveButton.textContent = 'Save';
      saveButton.disabled = isCurrentAdministrator ||
        roleSelect.value === assignedRoleCode;

      roleSelect.addEventListener('change', () => {
        saveButton.disabled = isCurrentAdministrator ||
          roleSelect.value === assignedRoleCode;
      });

      saveButton.addEventListener('click', async () => {
        const nextRoleCode = roleSelect.value;
        saveButton.disabled = true;
        roleSelect.disabled = true;
        saveButton.textContent = 'Saving...';
        showMessage('');

        try {
          const response = await fetch(`/api/admin/people/${encodeURIComponent(personId)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              administratorId,
              roleCode: nextRoleCode
            })
          });
          const result = await response.json();
          if (!response.ok) {
            throw new Error(result.error || 'Unable to update this role.');
          }

          assignedRoleCode = String(result.RoleCode);
          roleSelect.value = assignedRoleCode;
          showMessage(result.message || 'Role updated successfully.');
        } catch (error) {
          showMessage(error instanceof Error ? error.message : 'Unable to update this role.', true);
        } finally {
          roleSelect.disabled = isCurrentAdministrator;
          saveButton.textContent = 'Save';
          saveButton.disabled = isCurrentAdministrator ||
            roleSelect.value === assignedRoleCode;
        }
      });

      actionCell.appendChild(saveButton);
      row.append(roleCell, actionCell);
      tableBody.appendChild(row);
    });
  }

  async function loadPeople() {
    tableBody.replaceChildren();
    const loadingRow = document.createElement('tr');
    const loadingCell = makeCell('Loading people...');
    loadingCell.colSpan = 4;
    loadingRow.appendChild(loadingCell);
    tableBody.appendChild(loadingRow);
    peopleCount.textContent = 'Loading...';
    showMessage('');

    try {
      const query = new URLSearchParams({ administratorId: String(administratorId) });
      const response = await fetch(`/api/admin/people?${query.toString()}`);
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Unable to load people.');
      }
      renderPeople(result.people, result.roles);
    } catch (error) {
      peopleCount.textContent = 'Unavailable';
      const errorRow = document.createElement('tr');
      const errorCell = makeCell('People could not be loaded.');
      errorCell.colSpan = 4;
      errorRow.appendChild(errorCell);
      tableBody.replaceChildren(errorRow);
      showMessage(error instanceof Error ? error.message : 'Unable to load people.', true);
    }
  }

  loadPeople();
})();
