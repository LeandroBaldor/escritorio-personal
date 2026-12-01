import { expect, test } from '@playwright/test';

test('persiste notas, movimiento, diario y gastos', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await expect(page.locator('header').getByRole('navigation')).toHaveCount(0);
  await expect(page.locator('header')).not.toContainText('Notas');
  await expect(page.locator('header').getByRole('link', { name: 'Mi diario' })).toHaveCount(0);
  await expect(page.locator('header').getByRole('link', { name: 'Gastos' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Mi diario', exact: true })).toBeVisible();
  await expect(page.locator('main').getByRole('link', { name: 'Gastos', exact: true })).toBeVisible();
  await page.getByPlaceholder('¿Qué necesitás recordar?').fill('Pagar luz');
  await page.getByRole('button', { name: 'Rosa' }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Rosa' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/^#/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Agregar nota' }).click();
  await expect(page.getByText('Pagar luz', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Texto de nota')).toHaveCount(0);
  await expect(page.locator('.note textarea, .note input')).toHaveCount(0);
  const fold = await page.locator('.note').evaluate(element => {
    const style = getComputedStyle(element, '::after');
    return { top: style.top, right: style.right, pointerEvents: style.pointerEvents, borderBottomWidth: style.borderBottomWidth };
  });
  expect(fold).toEqual({ top: '0px', right: '0px', pointerEvents: 'none', borderBottomWidth: '20px' });
  await expect(page.locator('.palette')).toHaveCount(0);
  await expect(page.getByText('Mover a', { exact: true })).toHaveCount(0);
  const noteBox = (await page.locator('.note').boundingBox())!;
  const columnWidth = await page.locator('.column').first().evaluate(element => element.getBoundingClientRect().width);
  // Notas cuadradas: dos por fila (tres si la columna es ancha).
  expect(noteBox.width).toBeLessThanOrEqual(columnWidth * .52);
  expect(Math.abs(noteBox.width - noteBox.height)).toBeLessThanOrEqual(1);
  await page.locator('.note-text').evaluate((source, target) => {
    const transfer = new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: transfer }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: transfer }));
  }, await page.locator('.column').nth(1).elementHandle());
  await page.getByText('Historial').click();
  await expect(page.getByText('En progreso:', { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Pagar luz', { exact: true })).toBeVisible();
  await expect(page.locator('.note')).toHaveCSS('background-color', 'rgb(247, 183, 195)');
  await page.getByRole('link', { name: 'Mi diario', exact: true }).click();
  page.once('dialog', dialog => dialog.accept('Semana'));
  await page.getByRole('button', { name: 'Crear mi primera carpeta' }).click();
  const journalPage = page.getByLabel('Página del diario');
  await journalPage.fill('Algo importante');
  await expect(page.getByText('15 / 2.000', { exact: true })).toBeVisible();
  await expect(journalPage).toBeFocused();
  await expect(journalPage).toHaveCSS('outline-style', 'none');
  await expect(journalPage).toHaveCSS('caret-color', 'rgb(106, 56, 42)');
  const rootFontSize = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  await expect(journalPage).toHaveCSS('line-height', `${Math.round(rootFontSize * 2)}px`);
  const journalFont = await journalPage.evaluate(element => getComputedStyle(element).fontFamily);
  expect(journalFont).toContain('Segoe Print');
  expect(journalFont).toContain('cursive');
  await journalPage.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Emoticones' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  const greenButton = page.getByRole('button', { name: 'Verde' });
  await expect(greenButton).toBeFocused();
  await expect(greenButton).toHaveCSS('outline-style', 'solid');
  await expect(greenButton).toHaveCSS('outline-width', '3px');
  await expect(greenButton).toHaveCSS('outline-color', 'rgb(244, 189, 88)');
  await page.getByRole('link', { name: 'Escritorio Personal' }).click();
  await page.locator('main').getByRole('link', { name: 'Gastos', exact: true }).click();
  const today = await page.evaluate(() => { const now = new Date(); return `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`; });
  await expect(page.getByLabel('Fecha del gasto', { exact: true })).toHaveValue(today);
  const addCalendar = page.getByLabel('Abrir calendario de fecha del gasto');
  await expect(addCalendar).toBeVisible();
  await page.evaluate(() => {
    (window as typeof window & { calendarOpenCount?: number }).calendarOpenCount = 0;
    HTMLInputElement.prototype.showPicker = function () {
      (window as typeof window & { calendarOpenCount?: number }).calendarOpenCount! += 1;
    };
  });
  const calendarBox = await addCalendar.boundingBox();
  expect(calendarBox).not.toBeNull();
  await addCalendar.click();
  await expect.poll(() => page.evaluate(() => (window as typeof window & { calendarOpenCount?: number }).calendarOpenCount)).toBe(1);
  await page.evaluate(() => {
    const state = window as typeof window & { calendarFallbackCount?: number };
    state.calendarFallbackCount = 0;
    HTMLInputElement.prototype.showPicker = () => { throw new DOMException('Picker unavailable'); };
    document.querySelector<HTMLInputElement>('input[aria-label="Selector de fecha del gasto"]')!.addEventListener('click', () => { state.calendarFallbackCount! += 1; });
  });
  await addCalendar.click();
  await expect.poll(() => page.evaluate(() => (window as typeof window & { calendarFallbackCount?: number }).calendarFallbackCount)).toBe(1);
  await page.getByLabel('Fecha del gasto', { exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(addCalendar).toBeFocused();
  await expect(addCalendar).toHaveCSS('outline-style', 'solid');
  await expect(addCalendar).toHaveCSS('width', '44px');
  await expect(addCalendar).toHaveCSS('height', '44px');
  await expect(addCalendar).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Monto del gasto en pesos')).toBeFocused();
  await page.getByLabel('Selector de fecha del gasto').fill('2026-07-23');
  await expect(page.getByLabel('Fecha del gasto', { exact: true })).toHaveValue('23/07/2026');
  const formLabels = page.locator('.calculator form label');
  await expect(formLabels.nth(0)).toContainText('Gasto');
  await expect(formLabels.nth(1)).toContainText('Categoría');
  await expect(formLabels.nth(2)).toContainText('Fecha');
  await expect(formLabels.nth(3)).toContainText('Monto');
  await expect(formLabels.nth(4)).toContainText('Pagado');
  await page.getByPlaceholder('Ej. Electricidad').fill('Electricidad');
  await page.getByPlaceholder('0,00').fill('12,34');
  await page.getByRole('button', { name: 'Agregar' }).click();
  await expect(page.locator('.expense-row .money-input')).toContainText('$');
  await expect(page.getByLabel('Monto en pesos', { exact: true })).toHaveValue('12,34');
  await expect(page.locator('.expense-summary-total strong')).toContainText('12,34');
  await expect(page.locator('.expense-summary-total strong')).toContainText('$');
  await expect(page.getByLabel('Fecha', { exact: true })).toHaveValue('23/07/2026');
  const rowCalendar = page.getByLabel('Abrir calendario de fecha', { exact: true });
  await expect(rowCalendar).toBeVisible();
  await page.getByLabel('Fecha', { exact: true }).fill('31/02/2026');
  await page.getByLabel('Fecha', { exact: true }).blur();
  await expect(page.getByLabel('Fecha', { exact: true })).toHaveValue('31/02/2026');
  await expect(page.getByText('Concepto, fecha o monto inválido.', { exact: true })).toBeVisible();
  let storedExpense = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!).expenses.find((expense: { concept: string }) => expense.concept === 'Electricidad'));
  expect(storedExpense.date).toBe('2026-07-23');
  await rowCalendar.click();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Fecha', { exact: true })).toHaveValue('31/02/2026');
  storedExpense = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!).expenses.find((expense: { concept: string }) => expense.concept === 'Electricidad'));
  expect(storedExpense.date).toBe('2026-07-23');
  await page.getByLabel('Selector de fecha', { exact: true }).fill('2026-07-21');
  await expect(page.getByLabel('Fecha', { exact: true })).toHaveValue('21/07/2026');
  storedExpense = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!).expenses.find((expense: { concept: string }) => expense.concept === 'Electricidad'));
  expect(storedExpense.date).toBe('2026-07-21');
  await page.getByLabel('Monto en pesos', { exact: true }).fill('15.5');
  await page.getByLabel('Monto en pesos', { exact: true }).blur();
  await expect(page.getByLabel('Monto en pesos', { exact: true })).toHaveValue('15,50');
  const rowPaidSelect = page.getByLabel('Estado de pago', { exact: true });
  await expect(rowPaidSelect).toHaveValue('unpaid');
  await expect(rowPaidSelect).toHaveCSS('background-color', 'rgb(142, 60, 51)');
  await expect(rowPaidSelect).toHaveCSS('color', 'rgb(255, 255, 255)');
  await rowPaidSelect.selectOption('paid');
  await expect(rowPaidSelect).toHaveCSS('background-color', 'rgb(189, 231, 198)');
  await expect(rowPaidSelect).toHaveCSS('color', 'rgb(51, 35, 23)');
  storedExpense = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!).expenses.find((expense: { concept: string }) => expense.concept === 'Electricidad'));
  expect(storedExpense.paid).toBe(true);
  await page.reload();
  await expect(page.getByLabel('Concepto')).toHaveValue('Electricidad');
  await expect(page.getByLabel('Fecha', { exact: true })).toHaveValue('21/07/2026');
  storedExpense = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!).expenses.find((expense: { concept: string }) => expense.concept === 'Electricidad'));
  expect(storedExpense.date).toBe('2026-07-21');
  await expect(page.getByLabel('Monto en pesos', { exact: true })).toHaveValue('15,50');
  await expect(page.getByLabel('Estado de pago', { exact: true })).toHaveValue('paid');
});

test('mantiene vacía la fecha de un gasto legacy al editar otro campo', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.evaluate(() => localStorage.setItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001', JSON.stringify({ version: 1, notes: [], folders: [], expenses: [{ id: 'legacy', concept: 'Gasto anterior', cents: 1234 }] })));
  await page.reload();
  await page.locator('main').getByRole('link', { name: 'Gastos', exact: true }).click();
  await expect(page.getByLabel('Fecha', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Abrir calendario de fecha', { exact: true })).toBeVisible();
  await page.getByLabel('Concepto').fill('Gasto actualizado');
  await page.getByLabel('Concepto').blur();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!).expenses[0]);
  expect(stored).toEqual({ id: 'legacy', concept: 'Gasto actualizado', cents: 1234 });
});

test('renombra y borra carpetas de forma segura', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.getByRole('link', { name: 'Mi diario', exact: true }).click();
  for (const [index, name] of ['Primera', 'Segunda', 'Tercera'].entries()) {
    page.once('dialog', dialog => dialog.accept(name));
    await page.getByRole('button', { name: index === 0 ? 'Crear mi primera carpeta' : 'Nuevo diario' }).click();
  }
  await expect(page.getByLabel('Acciones de carpeta').getByRole('button')).toHaveText(['Editar nombre', 'Borrar diario', 'Nuevo diario']);
  await page.getByRole('button', { name: 'Segunda', exact: true }).click();
  await page.getByLabel('Página del diario').fill('Texto que debe conservarse');
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!).folders.find((folder: { name: string }) => folder.name === 'Segunda'));

  page.once('dialog', dialog => dialog.accept('   '));
  await page.getByRole('button', { name: 'Editar nombre' }).click();
  await expect(page.getByRole('button', { name: 'Segunda', exact: true })).toBeVisible();
  page.once('dialog', dialog => dialog.accept('  Semana  '));
  await page.getByRole('button', { name: 'Editar nombre' }).click();
  await expect(page.getByRole('button', { name: 'Semana', exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Semana', exact: true }).click();
  await expect(page.getByLabel('Página del diario')).toHaveText('Texto que debe conservarse');
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!).folders.find((folder: { name: string }) => folder.name === 'Semana'));
  expect(after.id).toBe(before.id);
  expect(after.pages[0].id).toBe(before.pages[0].id);

  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Borrar diario' }).click();
  await expect(page.getByRole('button', { name: 'Semana', exact: true })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Borrar diario' }).click();
  await expect(page.getByText('Tercera · Hoja')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Primera', exact: true })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Borrar diario' }).click();
  await expect(page.getByText('Primera · Hoja')).toBeVisible();
});

test('al borrar la última carpeta muestra el diario vacío', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.getByRole('link', { name: 'Mi diario', exact: true }).click();
  page.once('dialog', dialog => dialog.accept('Única'));
  await page.getByRole('button', { name: 'Crear mi primera carpeta' }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Borrar diario' }).click();
  await expect(page.getByRole('heading', { name: 'Tu diario está listo' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tu diario está listo' })).toBeVisible();
});

test('rechaza backup inválido y restaura uno válido con confirmación', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  page.once('dialog', async dialog => {
    expect(dialog.message()).toContain('versión compatible');
    await dialog.accept();
  });
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  const backup = { version: 1, notes: [{ id: 'n', text: 'Restaurada\nSegunda línea', color: '#ffe783', status: 'todo', history: [{ status: 'todo', at: '2026-01-01T00:00:00.000Z' }] }], folders: [], expenses: [] };
  await page.locator('input[type=file]').setInputFiles({ name: 'ok.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByRole('dialog', { name: '¿Restaurar esta copia?' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar restauración' }).click();
  await expect(page.locator('.note-text')).toHaveText('Restaurada\nSegunda línea');
  await expect(page.locator('.note textarea, .note input')).toHaveCount(0);
});

test('conserva texto multilínea y permite mover solo arrastrando la tarjeta', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.getByPlaceholder('¿Qué necesitás recordar?').fill('Primera línea\nSegunda línea');
  await page.getByRole('button', { name: 'Agregar nota' }).click();
  const note = page.locator('.note');
  await expect(note.locator('.note-text')).toHaveCSS('white-space', 'pre-wrap');
  await expect(note.locator('.note-text')).toContainText('Primera línea\nSegunda línea');
  await note.getByText('Historial').click();
  await expect(note.locator('details')).toHaveAttribute('open', '');
  await expect(page.locator('.column').first().locator('.note')).toHaveCount(1);
  const blockedDrag = await note.evaluate(element => {
    element.querySelector('summary')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    const drag = new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() });
    return !element.dispatchEvent(drag);
  });
  expect(blockedDrag).toBe(true);
  await expect(note).toHaveAttribute('draggable', 'true');
  await expect(note.locator('.note-actions, .note-order-actions')).toHaveCount(0);
  await expect(note.getByRole('button')).toHaveText(['Borrar', 'Editar']);
  await page.reload();
  await expect(page.locator('.note-text')).toContainText('Primera línea\nSegunda línea');
});

test('guarda una nota en el disquete conservando el historial y permite restaurarla o borrarla', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await expect(page.getByRole('link', { name: 'Notas guardadas', exact: false })).toBeVisible();
  await page.evaluate(() => {
    const at = '2026-01-01T00:00:00.000Z';
    localStorage.setItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001', JSON.stringify({ version: 1, notes: [
      { id: 'a', text: 'Nota A', color: '#ffe783', status: 'doing', history: [{ status: 'todo', at }, { status: 'doing', at }] },
    ], folders: [], expenses: [] }));
  });
  await page.reload();
  await page.locator('.note-text').evaluate((source, target) => {
    const transfer = new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: transfer }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, await page.locator('.floppy').elementHandle());
  await expect(page.locator('.note')).toHaveCount(0);
  let stored = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!));
  expect(stored.notes[0].archivedAt).toBeTruthy();
  expect(stored.notes[0].history).toHaveLength(2);

  await page.getByRole('link', { name: 'Notas guardadas', exact: false }).click();
  await expect(page.getByText('Nota A', { exact: true })).toBeVisible();
  await page.getByText('Historial').click();
  await expect(page.getByText('En progreso:', { exact: false })).toBeVisible();

  await page.getByRole('button', { name: 'Restaurar' }).click();
  await expect(page.getByRole('heading', { name: 'Todavía no guardaste ninguna nota' })).toBeVisible();
  stored = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!));
  expect(stored.notes[0].archivedAt).toBeUndefined();
  expect(stored.notes[0].status).toBe('doing');

  await page.getByRole('link', { name: 'Escritorio Personal' }).click();
  await expect(page.locator('.note-text')).toHaveText('Nota A');
});

test('reordena libremente, persiste y registra historial solo al cambiar de sección', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.evaluate(() => {
    const at = '2026-01-01T00:00:00.000Z';
    localStorage.setItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001', JSON.stringify({ version: 1, notes: [
      { id: 'a', text: 'Nota A', color: '#ffe783', status: 'todo', history: [{ status: 'todo', at }] },
      { id: 'b', text: 'Nota B', color: '#f7b7c3', status: 'todo', history: [{ status: 'todo', at }] },
      { id: 'c', text: 'Nota C', color: '#bde7c6', status: 'todo', history: [{ status: 'todo', at }] },
      { id: 'd', text: 'Nota D', color: '#bcdcf6', status: 'doing', history: [{ status: 'doing', at }] },
    ], folders: [], expenses: [] }));
  });
  await page.reload();
  const texts = (column: number) => page.locator('.column').nth(column).locator('.note-text').allTextContents();
  const dragTo = async (sourceId: string, targetId: string, columnIndex: number, position: 'before' | 'after' = 'before') => {
    const column = page.locator('.column').nth(columnIndex);
    await column.evaluate((targetColumn, { sourceId, targetId, position }) => {
      const source = document.querySelector<HTMLElement>(`.note[data-note-id="${sourceId}"]`)!;
      const target = document.querySelector<HTMLElement>(`.note[data-note-id="${targetId}"]`)!;
      const rect = target.getBoundingClientRect();
      const clientX = position === 'before' ? rect.left + 2 : rect.right - 2;
      const clientY = position === 'before' ? rect.top + 2 : rect.bottom - 2;
      const transfer = new DataTransfer();
      source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: transfer }));
      targetColumn.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX, clientY, dataTransfer: transfer }));
      targetColumn.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX, clientY, dataTransfer: transfer }));
      source.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: transfer }));
    }, { sourceId, targetId, position });
  };

  await dragTo('a', 'c', 0, 'after');
  await expect.poll(() => texts(0)).toEqual(['Nota B', 'Nota C', 'Nota A']);
  await dragTo('c', 'b', 0);
  await expect.poll(() => texts(0)).toEqual(['Nota C', 'Nota B', 'Nota A']);
  await dragTo('b', 'c', 0);
  await dragTo('a', 'c', 0);
  await expect.poll(() => texts(0)).toEqual(['Nota B', 'Nota A', 'Nota C']);
  let stored = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!));
  expect(stored.notes.find((note: { id: string }) => note.id === 'b').history).toHaveLength(1);
  await page.reload();
  await expect.poll(() => texts(0)).toEqual(['Nota B', 'Nota A', 'Nota C']);

  await dragTo('c', 'd', 1);
  await expect.poll(() => texts(1)).toEqual(['Nota C', 'Nota D']);
  stored = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!));
  const moved = stored.notes.find((note: { id: string }) => note.id === 'c');
  expect(moved.status).toBe('doing');
  expect(moved.history).toHaveLength(2);

  await expect(page.locator('.note-actions, .note-order-actions')).toHaveCount(0);
  await expect(page.locator('.note[data-note-id="d"]')).toHaveAttribute('draggable', 'true');
  stored = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!));
  expect(stored.notes.find((note: { id: string }) => note.id === 'd').history).toHaveLength(1);
});

test('carga meses, guarda gastos en su carpeta y los saca de la lista', async ({ page }) => {
  page.on('dialog', dialog => dialog.type() === 'prompt' ? dialog.accept('09/2026') : dialog.accept());
  await page.goto('/escritorio-personal/');
  await page.locator('main').getByRole('link', { name: 'Gastos', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cerrar mes' })).toHaveCount(0);
  await page.getByLabel('Cargar mes').fill('13/2026');
  await page.getByRole('button', { name: 'Crear carpeta' }).click();
  await expect(page.locator('.calculator').getByRole('alert')).toContainText('mm/aaaa');
  await page.getByLabel('Cargar mes').fill('8/2026');
  await page.getByRole('button', { name: 'Crear carpeta' }).click();
  await expect(page.getByText('Carpeta 08/2026 creada en el disquete.')).toBeVisible();
  await page.getByLabel('Cargar mes').fill('07/2026');
  await page.getByLabel('Cargar mes').press('Enter');
  await page.getByLabel('Cargar mes').fill('08/2026');
  await page.getByRole('button', { name: 'Crear carpeta' }).click();
  await expect(page.getByText('La carpeta 08/2026 ya existe.')).toBeVisible();
  for (const [concept, amount, category] of [['Luz', '1500', 'Casa'], ['Farmacia', '200,50', 'Médicos'], ['Gas', '900', 'Casa']]) {
    await page.getByPlaceholder('Ej. Electricidad').fill(concept);
    await page.getByLabel('Categoría del gasto').selectOption(category);
    await page.getByPlaceholder('0,00').fill(amount);
    await page.getByRole('button', { name: 'Agregar' }).click();
  }
  const rows = page.locator('.expense-row');
  await expect(rows.nth(0).getByLabel('Carpeta del mes')).toHaveText(/Elegí el mes/);
  await rows.nth(0).getByLabel('Carpeta del mes').click();
  await expect(rows.nth(0).getByRole('listbox').getByRole('option')).toHaveText(['07/2026', '08/2026']);
  const button = await rows.nth(0).getByLabel('Carpeta del mes').boundingBox();
  const list = await rows.nth(0).getByRole('listbox').boundingBox();
  expect(list!.y).toBeGreaterThan(button!.y + button!.height - 1);
  await rows.nth(0).getByLabel('Carpeta del mes').press('Escape');
  await expect(rows.nth(0).getByRole('listbox')).toHaveCount(0);
  await rows.nth(0).getByRole('button', { name: 'Guardar' }).click();
  await expect(rows.nth(0).getByRole('alert')).toContainText('Elegí la carpeta');
  await rows.nth(0).getByLabel('Carpeta del mes').click();
  await rows.nth(0).getByRole('listbox').getByRole('option', { name: '08/2026' }).click();
  await rows.nth(0).getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('“Luz” se guardó en 08/2026.')).toBeVisible();
  await expect(rows).toHaveCount(2);
  await expect(page.getByLabel('Concepto').first()).toHaveValue('Farmacia');
  await rows.nth(0).getByLabel('Carpeta del mes').click();
  await rows.nth(0).getByRole('listbox').getByRole('option', { name: '08/2026' }).click();
  await rows.nth(0).getByRole('button', { name: 'Guardar' }).click();
  await expect(rows).toHaveCount(1);
  await expect(page.locator('.expense-summary-total strong')).toContainText('900,00');
  await page.getByLabel('Mes de los subtotales').selectOption({ label: '08/2026' });
  await expect(page.locator('.expense-summary-total strong')).toContainText('1.700,50');
  await page.getByLabel('Mes de los subtotales').selectOption({ label: 'Gastos actuales' });
  await expect(page.locator('.expense-summary-total strong')).toContainText('900,00');
  await page.getByRole('link', { name: 'Meses guardados' }).click();
  await expect(page.locator('.month-folder-open strong')).toHaveText(['07/2026', '08/2026']);
  await page.getByRole('button', { name: 'Abrir 08/2026' }).click();
  const lines = page.locator('.ledger ol > li');
  await expect(lines).toHaveCount(2);
  await expect(lines.nth(0)).toContainText('Luz / Casa /');
  await expect(lines.nth(0)).toContainText('$\u00a01.500,00 / No pagado');
  await expect(lines.nth(1)).toContainText('Farmacia / Médicos /');
  await expect(page.locator('.ledger-total')).toContainText('$\u00a01.700,50');
  await page.getByRole('button', { name: 'Editar Luz' }).click();
  const form = page.getByRole('form', { name: 'Editar Luz' });
  await form.getByLabel('Gasto').fill('Electricidad');
  await form.getByLabel('Categoría').selectOption('Gastos mensuales');
  await form.getByLabel('Monto en pesos').fill('abc');
  await form.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  await form.getByLabel('Monto en pesos').fill('1800');
  await form.getByLabel('Estado de pago').selectOption('paid');
  await form.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(lines.nth(0)).toContainText('Electricidad / Gastos mensuales /');
  await expect(lines.nth(0)).toContainText('$\u00a01.800,00 / Pagado');
  await page.getByRole('button', { name: 'Editar Farmacia' }).click();
  await page.getByRole('form', { name: 'Editar Farmacia' }).getByLabel('Gasto').fill('Otra cosa');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(lines.nth(1)).toContainText('Farmacia / Médicos /');
  await page.getByRole('button', { name: 'Borrar Farmacia' }).click();
  await expect(lines).toHaveCount(1);
  await expect(page.locator('.ledger-total')).toContainText('$\u00a01.800,00');
  await page.reload();
  await page.getByRole('button', { name: 'Abrir 08/2026' }).click();
  await expect(lines).toHaveCount(1);
  await page.getByRole('button', { name: 'Editar nombre' }).click();
  await expect(page.locator('.ledger h2')).toHaveText('09/2026');
  await page.getByRole('button', { name: 'Borrar carpeta' }).click();
  await expect(page.locator('.month-folder-open strong')).toHaveText(['07/2026']);
});

test('edita el texto de una nota desde su tarjeta', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.getByPlaceholder('¿Qué necesitás recordar?').fill('Pagar luz');
  await page.getByRole('button', { name: 'Agregar nota' }).click();
  const note = page.locator('.note').first();
  await note.getByRole('button', { name: 'Editar' }).click();
  await note.getByLabel('Texto de la nota').fill('   ');
  await expect(note.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  await note.getByLabel('Texto de la nota').fill('Pagar gas');
  await note.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.locator('.note-text')).toHaveText('Pagar luz');
  await note.getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('Texto de la nota').fill('Pagar luz y gas');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.note-text')).toHaveText('Pagar luz y gas');
  await page.reload();
  await expect(page.locator('.note-text')).toHaveText('Pagar luz y gas');
});

test('el meme del escritorio va arriba de No iniciado con sus mismos bordes y nada se sale de la pantalla', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  const meme = (await page.locator('.desk-art').boundingBox())!;
  const column = (await page.locator('.column').first().boundingBox())!;
  expect(Math.abs(meme.x - column.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(meme.width - column.width)).toBeLessThanOrEqual(1);
  expect(meme.y + meme.height).toBeLessThanOrEqual(column.y);
  expect(column.y - (meme.y + meme.height)).toBeLessThan(40);
  // Los objetos del escritorio entran en la pantalla sin desplazamiento lateral.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('el meme del diario está sentado en el borde de arriba del libro', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/escritorio-personal/#/diario');
  page.once('dialog', dialog => dialog.accept('Psicologa'));
  await page.getByRole('button', { name: 'Crear mi primera carpeta' }).click();
  const art = (await page.locator('.book-art').boundingBox())!;
  const book = (await page.locator('.book').boundingBox())!;
  const desk = (await page.getByRole('link', { name: 'Mi Escritorio' }).boundingBox())!;
  // El asiento (69% de la altura) queda sobre el borde y las piernas cuelgan sobre el libro.
  expect(Math.abs(art.y + art.height * .69 - book.y)).toBeLessThanOrEqual(2);
  expect(art.x + art.width).toBeLessThan(desk.x);
});

test('el meme de gastos se apoya sobre el borde de arriba del rectángulo', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto('/escritorio-personal/#/gastos');
  const meme = (await page.locator('.calc-art img').boundingBox())!;
  const calculator = (await page.locator('.calculator').boundingBox())!;
  expect(Math.abs(calculator.y - (meme.y + meme.height))).toBeLessThanOrEqual(1);
  expect(meme.width).toBeGreaterThan(meme.height * 2);
});

test('Juegos: las tarjetas van justo debajo del encabezado y el meme ocupa el lugar libre sin tapar nada', async ({ page }) => {
  await page.goto('/escritorio-personal/#/juegos');
  const meme = (await page.locator('.games-art img').boundingBox())!;
  const cards = (await page.locator('.games-list').boundingBox())!;
  const icons = (await page.locator('.games-title > .section-objects').boundingBox())!;
  // El encabezado es el recuadro negro con el título, la bajada y la firma.
  const title = (await page.locator('.games-heading').boundingBox())!;
  expect(meme.width).toBeGreaterThan(80);
  expect(meme.y + meme.height).toBeLessThanOrEqual(cards.y);
  if (page.viewportSize()!.width > 800) {
    expect(meme.x).toBeGreaterThanOrEqual(title.x + title.width);
    expect(meme.x + meme.width).toBeLessThanOrEqual(icons.x);
    expect(cards.y - (icons.y + icons.height)).toBeLessThan(60);
  }
});

test('el calendario tiene el mes a la izquierda, se ven 4 filas de semana en la compu (días cuadrados en el celular) y el meme para justo en el borde de arriba del mes sin taparlo', async ({ page }) => {
  // Alto generoso (como una ventana de verdad) para que entren las 4 filas sin que el viewport chico del test las recorte.
  const vp = page.viewportSize()!;
  await page.setViewportSize({ width: vp.width, height: 900 });
  await page.goto('/escritorio-personal/#/calendario');
  const sheet = (await page.locator('.cal-sheet').boundingBox())!;
  const band = (await page.locator('.cal-band').boundingBox())!;
  const month = (await page.locator('.cal-band h2').boundingBox())!;
  const title = (await page.locator('.cal-page .section-title h1').boundingBox())!;
  const day = (await page.locator('.cal-day').nth(10).boundingBox())!;
  const meme = page.locator('.cal-art');
  if (page.viewportSize()!.width > 800) {
    // En la compu las filas se ajustan para que entren 4 semanas sin scrollear (no quedan cuadradas).
    const scrollBox = (await page.locator('.cal-grid-scroll').boundingBox())!;
    const weekdayRow = (await page.locator('.cal-weekday').first().boundingBox())!;
    expect(Math.abs(scrollBox.height - (weekdayRow.height + 4 * day.height))).toBeLessThanOrEqual(6);
    const art = (await meme.boundingBox())!;
    const icons = (await page.locator('.cal-page .section-title .section-objects').boundingBox())!;
    expect(month.x - sheet.x).toBeLessThan(sheet.width * .15);
    const w = page.viewportSize()!.width;
    if (w < 1500) {
      // Notebook (1200-1499px): meme beside title in header, small
      expect(art.x).toBeGreaterThanOrEqual(title.x + title.width);
      expect(art.x + art.width).toBeLessThanOrEqual(icons.x);
      expect(art.y + art.height).toBeLessThanOrEqual(band.y + 2);
    } else {
      // Full desktop (1500px+): meme between month and icons, sin tapar la banda (para justo en su borde de arriba)
      expect(month.x + month.width).toBeLessThanOrEqual(art.x);
      expect(art.y + art.height).toBeLessThanOrEqual(band.y + 2);
      expect(art.x).toBeGreaterThanOrEqual(title.x + title.width);
      expect(art.x + art.width).toBeLessThanOrEqual(icons.x);
    }
  } else {
    expect(Math.abs(day.width - day.height)).toBeLessThanOrEqual(1.5);
    const art = (await meme.boundingBox())!;
    expect(Math.abs(art.y + art.height - sheet.y)).toBeLessThanOrEqual(1);
    expect(art.y).toBeGreaterThanOrEqual(title.y + title.height);
  }
});

test('Juegos: en pantallas anchas el meme queda centrado arriba de la tarjeta del medio, en el medio de la pantalla', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto('/escritorio-personal/#/juegos');
  const meme = (await page.locator('.games-art img').boundingBox())!;
  const tiki = (await page.locator('.games-list > li').nth(2).boundingBox())!;
  expect(Math.abs(meme.x + meme.width / 2 - (tiki.x + tiki.width / 2))).toBeLessThanOrEqual(1);
  expect(Math.abs(meme.x + meme.width / 2 - 960)).toBeLessThanOrEqual(1);
  expect(meme.y + meme.height).toBeLessThanOrEqual(tiki.y);
});

test('Mis gastos: sin recuadro de Total arriba, disquete al lado del título y meme en la fila de los íconos', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto('/escritorio-personal/#/gastos');
  await expect(page.locator('.section-title .total')).toHaveCount(0);
  const title = (await page.locator('.section-title h1').boundingBox())!;
  const floppy = (await page.locator('.floppy--small').boundingBox())!;
  const meme = (await page.locator('.calc-art img').boundingBox())!;
  const icons = (await page.locator('.section-title > .section-objects').boundingBox())!;
  expect(floppy.x).toBeGreaterThanOrEqual(title.x + title.width);
  expect(floppy.y).toBeLessThan(title.y + title.height);
  expect(Math.abs(meme.x + meme.width / 2 - 960)).toBeLessThanOrEqual(1);
  expect(meme.x).toBeGreaterThanOrEqual(floppy.x + floppy.width);
  expect(meme.x + meme.width).toBeLessThanOrEqual(icons.x);
});

test('¡El piso es de lava!: se abre desde Juegos, corre el tiempo, la lava avisa a cuánto está y se pausa', async ({ page }) => {
  await page.goto('/escritorio-personal/#/juegos');
  await expect(page.getByText('La ciudad se inunda de lava', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: /El piso es de lava/ }).click();
  await expect(page.getByRole('heading', { name: '¡El piso es de lava!', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('lava-meters')).toHaveText('0 m');
  await expect(page.getByTestId('lava-time')).not.toHaveText('0:00.0');
  await expect(page.getByTestId('lava-distance')).not.toHaveText('0 m');
  await expect(page.getByTestId('lava-heli')).toHaveText(/^(¡Ya!|en) \d+ s$/);
  await expect(page.locator('.runner-pad button[aria-label="Subir"]')).toHaveCount(1);
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('lava-time').textContent();
  await page.waitForTimeout(400);
  await expect(page.getByTestId('lava-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Ciudad Tiburón: se abre desde Juegos, corre el tiempo para atrás, cuenta rescatados y tiburones y se pausa', async ({ page }) => {
  await page.goto('/escritorio-personal/#/juegos');
  await expect(page.getByText('convirtió las calles en canales llenos de tiburones', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: /Ciudad Tiburón/ }).click();
  await expect(page.getByRole('heading', { name: 'Ciudad Tiburón', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('tib-time')).toHaveText(/^9:5\d$/);
  await expect(page.getByTestId('tib-saved')).toHaveText('0 / 20');
  await expect(page.getByTestId('tib-sharks')).toHaveText(/^\d+ 🦈$/);
  await expect(page.locator('.runner-pad button[aria-label="Saltar"]')).toHaveCount(1);
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('tib-time').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('tib-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Gravity Swap: se abre desde Juegos, el escenario avanza, muestra las vidas y se pausa con Esc', async ({ page }) => {
  await page.goto('/escritorio-personal/#/juegos');
  await page.getByRole('link', { name: /Gravity Swap/ }).click();
  await expect(page.getByRole('heading', { name: 'Gravity Swap', level: 1 })).toBeVisible();
  // Al principio solo está el primer escenario; los demás se desbloquean al pasarlos.
  await expect(page.getByRole('button', { name: /Ciudad Futurista/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /La Luna/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('grav-level')).toHaveText('1/10');
  await expect(page.getByLabel('Vidas: 10')).toBeVisible();
  await expect(page.getByTestId('grav-progress')).not.toHaveText('0%', { timeout: 15000 });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('grav-progress').textContent();
  await page.waitForTimeout(800);
  await expect(page.getByTestId('grav-progress')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await expect(page.getByRole('heading', { name: 'Pausa' })).toHaveCount(0);
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Invasión: se abre desde Juegos, corre el tiempo, se dispara, se recarga y se pausa', async ({ page }) => {
  test.setTimeout(60000); // (en GitHub la compu es lenta: solo esperar que corra el reloj lleva hasta 15 s)
  await page.goto('/escritorio-personal/#/juegos');
  await expect(page.getByText('Los aliens se mezclan con la gente de la ciudad', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: /Invasión/ }).click();
  await expect(page.getByRole('heading', { name: 'Invasión', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('inv-time')).toHaveText(/^(10:00|9:5\d)$/);
  await expect(page.getByTestId('inv-time')).toHaveText(/^9:5\d$/, { timeout: 15000 });
  await expect(page.getByTestId('inv-humans')).toHaveText(/^[1-9]\d*$/);
  await expect(page.getByTestId('inv-aliens')).toHaveText('50');
  await expect(page.getByTestId('inv-score')).toHaveText('0');
  await expect(page.getByTestId('inv-ammo')).toHaveText('10 / 10');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('inv-ammo')).toHaveText('9 / 10');
  await page.keyboard.press('Space');
  const armory = page.getByRole('dialog', { name: 'Seleccioná un arma' });
  await expect(armory).toBeVisible();
  const weapons = armory.locator('.inv-weapon-card strong');
  await expect(weapons).toHaveText(['Rifle de francotirador', 'Ametralladora', 'Bazooka']);
  await expect.poll(() => armory.locator('img').evaluateAll(images => images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await expect(page.getByTestId('inv-ammo')).toHaveText('9 / 10');
  await armory.getByRole('button', { name: /Ametralladora/ }).click();
  await expect(page.getByTestId('inv-ammo')).toHaveText('48 / 48');
  await page.getByRole('button', { name: /Arsenal/ }).click();
  await expect(armory).toBeVisible();
  await page.keyboard.press('3');
  await expect(page.getByTestId('inv-ammo')).toHaveText('2 / 2');
  await page.keyboard.press('1');
  await expect(page.getByTestId('inv-ammo')).toHaveText('9 / 10');
  await expect(page.locator('button[aria-label="Mover la vista a la derecha"]')).toHaveCount(1); // en la compu está oculto: se usan las flechas
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('inv-time').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('inv-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await expect(page.getByRole('heading', { name: 'Pausa' })).toHaveCount(0);
  await page.keyboard.press('Escape'); // jugando, el mouse queda atrapado en el juego: Escape lo suelta (y pausa)
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('SkynetBall: se abre desde Juegos, se juega por cuartos, se tira arrastrando el mouse, corre el tiempo y se pausa', async ({ page }) => {
  await page.goto('/escritorio-personal/#/juegos');
  await page.getByRole('link', { name: /SkynetBall/ }).click();
  await expect(page.getByRole('heading', { name: 'SkynetBall', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('bol-points')).toHaveText('0');
  await expect(page.getByTestId('bol-fan')).toHaveText('Apagado');
  await expect(page.getByTestId('bol-quarter')).toHaveText('1/4°');
  const stage = (await page.locator('.runner-stage').boundingBox())!;
  const cx = stage.x + stage.width / 2, cy = stage.y + stage.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx - 80, cy + 60, { steps: 4 }); await page.mouse.up();
  await expect(page.getByTestId('bol-time')).not.toHaveText('2:00');
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('bol-time').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('bol-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('las notas son cuadradas y un texto largo achica la letra para entrar', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  const add = async (text: string) => {
    await page.getByPlaceholder('¿Qué necesitás recordar?').fill(text);
    await page.getByRole('button', { name: 'Agregar nota' }).click();
    const reject = page.getByRole('button', { name: 'Rechazar' });
    if (await reject.count()) await reject.click();
  };
  await add('Pagar luz');
  await add('Llamar al dentista para pedir turno, pasar por la farmacia a buscar los remedios, comprar pilas para el control remoto y regar todas las plantas del balcón antes de salir');
  const [short, long] = [page.locator('.note-text').first(), page.locator('.note-text').nth(1)];
  const size = (text: typeof short) => text.evaluate(element => parseFloat(getComputedStyle(element).fontSize));
  expect(await size(long)).toBeLessThan(await size(short));
  expect(await long.evaluate(element => element.scrollHeight <= element.clientHeight + 1)).toBe(true);
  await page.locator('.note summary').first().click();
  for (const note of await page.locator('.note').all()) {
    const box = (await note.boundingBox())!;
    expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
  }
});

test('organiza las notas guardadas en carpetas arrastrándolas', async ({ page }) => {
  page.on('dialog', dialog => dialog.type() === 'prompt' ? dialog.accept('Turnos médicos') : dialog.accept());
  await page.goto('/escritorio-personal/');
  await page.evaluate(() => {
    const at = '2026-01-01T00:00:00.000Z';
    const note = (id: string, text: string) => ({ id, text, color: '#bcdcf6', status: 'todo', history: [{ status: 'todo', at }], archivedAt: at });
    localStorage.setItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001', JSON.stringify({ version: 1, notes: [
      note('a', 'Turno Alteman miércoles 10 hs'), note('b', 'Resultados de sangre'),
    ], folders: [], expenses: [] }));
  });
  await page.reload();
  await page.getByRole('link', { name: 'Notas guardadas', exact: false }).click();
  await expect(page.getByText('Turno Alteman miércoles 10 hs', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Mover “Resultados de sangre” a una carpeta')).toHaveCount(0);
  await page.getByLabel('Nombre de la nueva carpeta').fill('Turnos');
  await page.getByRole('button', { name: 'Crear carpeta' }).click();
  await expect(page.getByRole('button', { name: 'Carpeta Turnos, 0 notas' })).toBeVisible();
  const card = page.locator('.saved-note').filter({ hasText: 'Turno Alteman' });
  await card.evaluate((source, target) => {
    const transfer = new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: transfer }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }));
    source.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: transfer }));
  }, await page.getByRole('button', { name: 'Carpeta Turnos, 0 notas' }).elementHandle());
  await expect(page.locator('.saved-note')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Carpeta Turnos, 1 notas' })).toBeVisible();
  await page.getByLabel('Mover “Resultados de sangre” a una carpeta').selectOption({ label: 'Turnos' });
  await expect(page.getByText('No hay notas sin carpeta.')).toBeVisible();
  await page.getByRole('button', { name: 'Carpeta Turnos, 2 notas' }).click();
  await expect(page.locator('.saved-note')).toHaveCount(2);
  await page.reload();
  await page.getByRole('button', { name: 'Carpeta Turnos, 2 notas' }).click();
  await page.getByRole('button', { name: 'Editar nombre' }).click();
  await expect(page.getByRole('heading', { name: '📁 Turnos médicos' })).toBeVisible();
  await page.getByRole('button', { name: 'Borrar carpeta' }).click();
  await expect(page.getByRole('button', { name: /^Carpeta / })).toHaveCount(0);
  await expect(page.locator('.saved-note')).toHaveCount(2);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001')!));
  expect(stored.noteFolders).toEqual([]);
  expect(stored.notes.every((note: { savedFolder?: string }) => note.savedFolder === undefined)).toBe(true);
});

test('abre carpetas de guardadas con doble clic y las reordena arrastrándolas', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.evaluate(() => {
    const at = '2026-01-01T00:00:00.000Z';
    localStorage.setItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001', JSON.stringify({ version: 1, notes: [
      { id: 'a', text: 'Turno dentista', color: '#bcdcf6', status: 'todo', history: [{ status: 'todo', at }], archivedAt: at, savedFolder: 'b' },
      { id: 'n', text: 'Nota suelta', color: '#ffe783', status: 'todo', history: [{ status: 'todo', at }], archivedAt: at },
    ], folders: [], expenses: [], noteFolders: [{ id: 'a', name: 'Recetas' }, { id: 'b', name: 'Turnos' }, { id: 'c', name: 'Estudios' }] }));
  });
  await page.reload();
  await page.getByRole('link', { name: 'Notas guardadas', exact: false }).click();
  const names = page.locator('.saved-folder strong');
  await expect(names).toHaveText(['Sin carpeta', 'Recetas', 'Turnos', 'Estudios']);
  await page.getByRole('button', { name: 'Carpeta Turnos, 1 notas' }).dblclick();
  await expect(page.getByRole('heading', { name: '📁 Turnos' })).toBeVisible();
  await expect(page.locator('.saved-note')).toHaveText([/Turno dentista/]);
  const drag = async (from: string, to: string, side: 'left' | 'right') => {
    const source = page.getByRole('button', { name: new RegExp(`^Carpeta ${from},`) });
    const target = page.getByRole('button', { name: new RegExp(`^Carpeta ${to},`) });
    const box = (await target.boundingBox())!;
    await source.evaluate((element, args) => {
      const transfer = new DataTransfer();
      const targetElement = document.querySelector(`[aria-label^="Carpeta ${args.to},"]`)!;
      element.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: transfer }));
      targetElement.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer, clientX: args.x, clientY: args.y }));
      targetElement.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer, clientX: args.x, clientY: args.y }));
      element.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: transfer }));
    }, { to, x: side === 'left' ? box.x + 4 : box.x + box.width - 4, y: box.y + box.height / 2 });
  };
  await drag('Estudios', 'Recetas', 'left');
  await expect(names).toHaveText(['Sin carpeta', 'Estudios', 'Recetas', 'Turnos']);
  await drag('Estudios', 'Turnos', 'right');
  await expect(names).toHaveText(['Sin carpeta', 'Recetas', 'Turnos', 'Estudios']);
  await page.getByRole('button', { name: 'Mover carpeta a la izquierda' }).click();
  await expect(names).toHaveText(['Sin carpeta', 'Turnos', 'Recetas', 'Estudios']);
  await expect(page.locator('.saved-note')).toHaveText([/Turno dentista/]);
  await page.reload();
  await expect(names).toHaveText(['Sin carpeta', 'Turnos', 'Recetas', 'Estudios']);
  await page.getByRole('button', { name: 'Sin carpeta, 1 notas' }).dblclick();
  await expect(page.locator('.saved-note')).toHaveText([/Nota suelta/]);
});

test('ordena las tarjetas de guardadas arrastrándolas', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.evaluate(() => {
    const note = (id: string, text: string, at: string) => ({ id, text, color: '#bcdcf6', status: 'todo', history: [{ status: 'todo', at }], archivedAt: at });
    localStorage.setItem('escritorio-personal-v1:00000000-0000-4000-8000-000000000001', JSON.stringify({ version: 1, notes: [
      note('a', 'Alfa', '2026-01-03T00:00:00.000Z'), note('b', 'Beta', '2026-01-02T00:00:00.000Z'), note('c', 'Gamma', '2026-01-01T00:00:00.000Z'),
    ], folders: [], expenses: [], noteFolders: [{ id: 'f', name: 'Turnos' }] }));
  });
  await page.reload();
  await page.getByRole('link', { name: 'Notas guardadas', exact: false }).click();
  const texts = page.locator('.saved-note .note-text');
  await expect(texts).toHaveText(['Alfa', 'Beta', 'Gamma']);
  const drop = async (from: string, to: string, side: 'left' | 'right') => {
    const box = (await page.locator('.saved-note').filter({ hasText: to }).boundingBox())!;
    await page.locator('.saved-note').filter({ hasText: from }).evaluate((source, args) => {
      const transfer = new DataTransfer();
      const target = [...document.querySelectorAll('.saved-note')].find(element => element.querySelector('.note-text')!.textContent === args.to)!;
      source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: transfer }));
      target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer, clientX: args.x, clientY: args.y }));
      target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer, clientX: args.x, clientY: args.y }));
      source.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: transfer }));
    }, { to, x: side === 'left' ? box.x + 4 : box.x + box.width - 4, y: box.y + box.height / 2 });
  };
  await drop('Gamma', 'Alfa', 'left');
  await expect(texts).toHaveText(['Gamma', 'Alfa', 'Beta']);
  await drop('Gamma', 'Beta', 'right');
  await expect(texts).toHaveText(['Alfa', 'Beta', 'Gamma']);
  await page.getByRole('button', { name: 'Mover “Beta” antes' }).click();
  await expect(texts).toHaveText(['Beta', 'Alfa', 'Gamma']);
  await expect(page.getByRole('button', { name: 'Mover “Beta” antes' })).toBeDisabled();
  await page.reload();
  await expect(texts).toHaveText(['Beta', 'Alfa', 'Gamma']);
  await page.getByLabel('Mover “Alfa” a una carpeta').selectOption({ label: 'Turnos' });
  await expect(texts).toHaveText(['Beta', 'Gamma']);
  await page.getByRole('button', { name: 'Carpeta Turnos, 1 notas' }).click();
  await expect(texts).toHaveText(['Alfa']);
});

test('los accesos de Mi diario llevan al escritorio y a gastos', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.getByRole('link', { name: 'Mi diario', exact: true }).click();
  const nav = page.getByRole('navigation', { name: 'Ir a otras secciones' });
  await expect(nav.getByRole('link', { name: 'Mi Escritorio' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Gastos' })).toContainText('Gastos');
  await nav.getByRole('link', { name: 'Mi Escritorio' }).click();
  await expect(page.getByRole('heading', { name: 'Notas del escritorio' })).toBeVisible();
  await page.getByRole('link', { name: 'Mi diario', exact: true }).click();
  await page.getByRole('navigation', { name: 'Ir a otras secciones' }).getByRole('link', { name: 'Gastos' }).click();
  await expect(page.getByRole('heading', { name: 'Mis gastos' })).toBeVisible();
});

test('los accesos de Mis gastos llevan al escritorio y al diario', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.locator('main').getByRole('link', { name: 'Gastos', exact: true }).click();
  const links = page.getByRole('navigation', { name: 'Ir a otras secciones' });
  await expect(links.getByRole('link')).toHaveText(['Escritorio', 'Mi diario', /Calendario$/, 'Juegos']);
  await links.getByRole('link', { name: 'Mi diario' }).click();
  await expect(page.getByRole('heading', { name: 'Mi diario', exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Ir a otras secciones' }).getByRole('link', { name: 'Gastos' }).click();
  await page.getByRole('navigation', { name: 'Ir a otras secciones' }).getByRole('link', { name: 'Mi Escritorio' }).click();
  await expect(page.getByRole('heading', { name: 'Notas del escritorio' })).toBeVisible();
});

test('el diario inserta emoticones y mantiene los renglones parejos', async ({ page }) => {
  page.on('dialog', dialog => dialog.accept('Emociones'));
  await page.goto('/escritorio-personal/');
  await page.getByRole('link', { name: 'Mi diario', exact: true }).click();
  await page.getByRole('button', { name: 'Crear mi primera carpeta' }).click();
  const editor = page.getByRole('textbox', { name: 'Página del diario' });
  await editor.evaluate(el => { el.innerHTML = '<b>Lunes 20/07</b><br>Me sigo levantando con <s>mucha</s> <font color="#1a7431">angustia</font> 😰<br><br><b>Miércoles</b> 🎵<br>Hoy'; });
  await editor.click();
  await page.getByRole('button', { name: 'Emoticones' }).click();
  await page.getByRole('button', { name: '😊' }).click();
  await expect(page.getByRole('group', { name: 'Elegí un emoticón' })).toHaveCount(0);
  await expect(editor).toContainText('😊');
  const lines = await editor.evaluate(el => {
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
    const top = el.getBoundingClientRect().top;
    return { lineHeight, offsets: [...el.querySelectorAll('br')].map(br => { const range = document.createRange(); range.selectNode(br); return (range.getBoundingClientRect().top - top) / lineHeight; }) };
  });
  expect(Number.isInteger(lines.lineHeight)).toBe(true);
  // Cada renglón queda a un número entero de renglones del primero (-0,05 y 0,95 también están parejos).
  for (const offset of lines.offsets) { const apart = offset - lines.offsets[0]; expect(Math.abs(apart - Math.round(apart))).toBeLessThan(0.03); }
});

test('el calendario muestra las notas con fecha y cambia de mes con las flechas', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.getByPlaceholder('¿Qué necesitás recordar?').fill('Turno dentista hoy 9:15');
  await page.getByRole('button', { name: 'Agregar nota' }).click();
  await page.locator('main').getByRole('link', { name: 'Calendario' }).click();
  await expect(page.getByRole('heading', { name: 'Calendario', exact: true })).toBeVisible();
  await expect(page.getByPlaceholder('Ej. Turno Altamar 13/10 10:30')).toHaveCount(0);
  await expect(page.locator('.cal-chip.cal-cat--trabajo', { hasText: 'Turno dentista' })).toHaveText('09:15 Turno dentista');
  await expect(page.locator('.cal-day-panel')).toContainText('Turno dentista');
  const month = page.locator('.cal-band h2');
  const current = await month.textContent();
  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(month).not.toHaveText(current!);
  await page.getByRole('button', { name: 'Mes anterior' }).click();
  await expect(month).toHaveText(current!);
  await page.getByRole('navigation', { name: 'Ir a otras secciones' }).getByRole('link', { name: 'Mi Escritorio' }).click();
  await expect(page.getByRole('heading', { name: 'Notas del escritorio' })).toBeVisible();
});

test('el calendario lista las posibles fechas para aprobarlas con la flecha o descartarlas con la X', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  for (const text of ['Turno pediatra 25.12', 'Comprar regalo el 15']) {
    await page.getByPlaceholder('¿Qué necesitás recordar?').fill(text);
    await page.getByRole('button', { name: 'Agregar nota' }).click();
  }
  await page.locator('main').getByRole('link', { name: 'Calendario' }).click();
  const doubts = page.locator('.cal-doubt');
  await expect(doubts).toHaveCount(2);
  await expect(page.getByLabel('Día de Turno pediatra 25.12', { exact: true })).toHaveValue(/^25\/12\/\d{4}$/);
  await page.getByRole('button', { name: 'Sí, Turno pediatra 25.12 es una fecha' }).click();
  await page.getByRole('button', { name: 'Comprar regalo el 15 no es una fecha' }).click();
  await expect(doubts).toHaveCount(0);
  await expect(page.locator('.cal-band h2')).toContainText('diciembre');
  await expect(page.locator('.cal-chip', { hasText: 'Turno pediatra' })).toHaveText('Turno pediatra');
  await page.reload();
  await expect(page.locator('.cal-doubt')).toHaveCount(0);
});

test('al agregar una nota con una posible fecha el escritorio pregunta en el momento', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.getByPlaceholder('¿Qué necesitás recordar?').fill('Comprar pan');
  await page.getByRole('button', { name: 'Agregar nota' }).click();
  const addDate = page.getByRole('form', { name: 'Agregar fecha a Comprar pan' });
  await expect(addDate).toContainText('¿Le agregás una fecha?');
  await expect(addDate.getByRole('button', { name: 'Agregar', exact: true })).toBeDisabled();
  await addDate.getByRole('button', { name: 'Rechazar' }).click();
  await expect(page.locator('.date-ask')).toHaveCount(0);
  await page.getByPlaceholder('¿Qué necesitás recordar?').fill('Turno Altamar 13/10');
  await page.getByRole('button', { name: 'Agregar nota' }).click();
  await expect(page.locator('.date-ask')).toHaveCount(0);
  await page.getByPlaceholder('¿Qué necesitás recordar?').fill('Turno pediatra 25.12');
  await page.getByRole('button', { name: 'Agregar nota' }).click();
  await expect(page.locator('.date-ask')).toContainText('¿Esto es una fecha?');
  await page.getByRole('button', { name: 'Sí, Turno pediatra 25.12 es una fecha' }).click();
  await expect(page.locator('.date-ask')).toHaveCount(0);
  await page.locator('main').getByRole('link', { name: 'Calendario' }).click();
  await expect(page.locator('.cal-doubt')).toHaveCount(0);
  for (let step = 0; step < 12 && !(await page.locator('.cal-band h2').textContent())?.includes('diciembre'); step += 1) await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(page.locator('.cal-band h2')).toContainText('diciembre');
  await expect(page.locator('.cal-chip', { hasText: 'Turno pediatra' })).toHaveCount(1);
});

test('el calendario agrega tareas con día y categoría, y deja cambiar la categoría', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.locator('main').getByRole('link', { name: 'Calendario' }).click();
  const form = page.getByRole('form', { name: 'Agregar tarea' });
  await form.getByPlaceholder('Ej. Turno Altamar').fill('Reunión con el cliente');
  await form.getByLabel('Hora', { exact: true }).fill('15:00');
  await expect(form.locator('select')).toHaveValue('Trabajo');
  await form.getByRole('button', { name: 'Agregar' }).click();
  const chip = page.locator('.cal-chip', { hasText: 'Reunión con el cliente' });
  await expect(chip).toHaveText('15:00 Reunión con el cliente');
  await expect(chip).toHaveClass(/cal-cat--trabajo/);
  await expect(page.getByRole('form', { name: 'Editar Reunión con el cliente' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Editar Reunión con el cliente' }).click();
  const editor = page.getByRole('form', { name: 'Editar Reunión con el cliente' });
  await editor.getByLabel('Categoría').selectOption('Personal');
  await expect(chip).toHaveClass(/cal-cat--trabajo/);
  await editor.getByRole('button', { name: 'Guardar' }).click();
  await expect(chip).toHaveClass(/cal-cat--personal/);
  await page.reload();
  await expect(page.locator('.cal-chip', { hasText: 'Reunión con el cliente' })).toHaveClass(/cal-cat--personal/);
});

test('a una nota nueva sin fecha se le puede agregar día y hora para el calendario', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.getByPlaceholder('¿Qué necesitás recordar?').fill('Llamar al plomero');
  await page.getByRole('button', { name: 'Agregar nota' }).click();
  const addDate = page.getByRole('form', { name: 'Agregar fecha a Llamar al plomero' });
  const today = new Date();
  const day = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;
  await expect(addDate.getByLabel('Agregar fecha', { exact: true })).toHaveAttribute('placeholder', 'dd/mm/yyyy');
  await addDate.getByLabel('Agregar fecha', { exact: true }).fill(day);
  await addDate.getByLabel('Hora', { exact: true }).fill('1830');
  await addDate.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(page.locator('.date-ask')).toHaveCount(0);
  await page.locator('main').getByRole('link', { name: 'Calendario' }).click();
  await expect(page.locator('.cal-chip', { hasText: 'Llamar al plomero' })).toHaveText('18:30 Llamar al plomero');
});

test('una nota con solo un día de la semana pide confirmar la fecha', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.getByPlaceholder('¿Qué necesitás recordar?').fill('Lunes Telecentro');
  await page.getByRole('button', { name: 'Agregar nota' }).click();
  const confirm = page.getByRole('form', { name: 'Agregar fecha a Lunes Telecentro' });
  await expect(confirm).toContainText('¿Confirmás la fecha?');
  await expect(confirm.getByLabel('Agregar fecha', { exact: true })).toHaveValue(/^\d{2}\/\d{2}\/\d{4}$/);
  await expect(confirm.getByRole('button', { name: 'Agregar', exact: true })).toBeEnabled();
  await confirm.getByRole('button', { name: 'Rechazar' }).click();
  await expect(page.locator('.date-ask')).toHaveCount(0);
  await page.locator('main').getByRole('link', { name: 'Calendario' }).click();
  await expect(page.locator('.cal-doubt')).toHaveCount(0);
  for (let step = 0; step < 2; step += 1) {
    await expect(page.locator('.cal-chip', { hasText: 'Telecentro' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Mes siguiente' }).click();
  }
});

test('en el panel del día se editan categoría, fecha y hora de una nota y se guardan', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.getByPlaceholder('¿Qué necesitás recordar?').fill('Turno dentista hoy');
  await page.getByRole('button', { name: 'Agregar nota' }).click();
  await page.locator('main').getByRole('link', { name: 'Calendario' }).click();
  await expect(page.getByRole('link', { name: 'Ver nota' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Editar Turno dentista' }).click();
  const editor = page.getByRole('form', { name: 'Editar Turno dentista' });
  await expect(editor.getByLabel('Fecha de Turno dentista', { exact: true })).toHaveValue(/^\d{2}\/\d{2}\/\d{4}$/);
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const day = `${String(tomorrow.getDate()).padStart(2, '0')}/${String(tomorrow.getMonth() + 1).padStart(2, '0')}/${tomorrow.getFullYear()}`;
  await editor.getByLabel('Categoría').selectOption('Trabajo');
  await editor.getByLabel('Fecha de Turno dentista', { exact: true }).fill(day);
  await editor.getByLabel('Hora de Turno dentista', { exact: true }).fill('9:45');
  await editor.getByRole('button', { name: 'Guardar' }).click();
  const chip = page.locator('.cal-chip', { hasText: 'Turno dentista' });
  await expect(chip).toHaveText('09:45 Turno dentista');
  await expect(chip).toHaveClass(/cal-cat--trabajo/);
  await expect(page.locator('#cal-day-title')).toContainText(String(tomorrow.getDate()));
  await page.reload();
  await expect(page.locator('.cal-chip', { hasText: 'Turno dentista' })).toHaveText('09:45 Turno dentista');
});

test('los gastos se editan en el panel del día con el mismo formato que las notas', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.locator('main').getByRole('link', { name: 'Gastos', exact: true }).click();
  await page.getByPlaceholder('Ej. Electricidad').fill('Claro');
  await page.getByLabel('Monto del gasto en pesos').fill('18636,07');
  await page.getByRole('button', { name: 'Agregar' }).click();
  await page.getByRole('navigation', { name: 'Ir a otras secciones' }).getByRole('link', { name: 'Calendario' }).click();
  await page.getByRole('button', { name: /^Editar Claro/ }).click();
  const editor = page.getByRole('form', { name: /^Editar Claro/ });
  await expect(editor.getByLabel('Categoría')).toHaveValue('Plata');
  await expect(page.getByRole('link', { name: 'Ver gasto' })).toHaveCount(0);
  await editor.getByLabel(/^Hora de Claro/).fill('09:00');
  await editor.getByLabel('Categoría').selectOption('Trabajo');
  await editor.getByRole('button', { name: 'Guardar' }).click();
  const chip = page.locator('.cal-chip', { hasText: 'Claro' });
  await expect(chip).toHaveText(/^09:00 Claro/);
  await expect(chip).toHaveClass(/cal-cat--trabajo/);
  await page.reload();
  await expect(page.locator('.cal-chip', { hasText: 'Claro' })).toHaveClass(/cal-cat--trabajo/);
});

test('la sección Juegos abre ¡Cuidado, bloques! y el juego suma puntos', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  await page.locator('main').getByRole('link', { name: 'Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Ir a otras secciones' }).getByRole('link')).toHaveText(['Escritorio', 'Mi diario', /Gastos$/, /Calendario$/]);
  await page.getByRole('link', { name: /Cuidado, bloques/ }).click();
  await page.getByRole('button', { name: 'Jugar' }).click();
  // Se pausa enseguida (antes de que una pieza pueda aplastar al personaje) y después sigue sumando puntos.
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await expect(page.getByTestId('runner-points')).not.toHaveText('0');
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Trepaluna: se abre desde Juegos, corre el tiempo, muestra la altura y se pausa', async ({ page }) => {
  await page.goto('/escritorio-personal/#/juegos');
  await expect(page.locator('.games-list > li')).toHaveCount(15);
  await page.getByRole('link', { name: /Trepaluna/ }).click();
  await expect(page.getByRole('heading', { name: 'Trepaluna', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('trepa-meters')).toHaveText('0');
  await expect(page.getByTestId('trepa-time')).not.toHaveText('0:00.0');
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('trepa-time').textContent();
  await page.waitForTimeout(400);
  await expect(page.getByTestId('trepa-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

// Diseño adaptable: en celulares y tablets (en vertical y en horizontal) ninguna sección se sale de la pantalla
// y los memes se ven enteros, sin deformarse.
test('en celulares y tablets las secciones entran en la pantalla y se ven todos los memes', async ({ browser }) => {
  test.slow();
  const devices = [[390, 844], [844, 390], [768, 1024], [1024, 768], [1180, 820]] as const;
  const pages: [string, string | null][] = [['', 'meme-conspiracion'], ['diario', 'meme-keanu'], ['gastos', 'meme-calculos'], ['calendario', 'meme-interstellar'], ['juegos', 'meme-jigsaw'], ['guardadas', null]];
  for (const [width, height] of devices) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: width < 1100 });
    const page = await context.newPage();
    await page.goto('/escritorio-personal/#/diario');
    page.once('dialog', dialog => dialog.accept('Mi diario'));
    await page.getByRole('button', { name: 'Crear mi primera carpeta' }).click();
    for (const [path, meme] of pages) {
      await page.goto(`/escritorio-personal/#/${path}`);
      await expect(page.locator('main section').first()).toBeVisible();
      const where = `${width}x${height} /${path}`;
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${where}: sin scroll horizontal`).toBe(true);
      if (!meme) continue;
      const image = page.locator(`img[src*="${meme}"]`);
      await expect(image, `${where}: se ve el meme`).toBeVisible();
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), `${where}: el meme cargó`).toBe(true);
      const box = (await image.boundingBox())!;
      const natural = await image.evaluate((img: HTMLImageElement) => img.naturalWidth / img.naturalHeight);
      expect(Math.max(box.width, box.height), `${where}: el meme tiene buen tamaño`).toBeGreaterThan(110);
      expect(Math.abs(box.width / box.height / natural - 1), `${where}: el meme no se deforma`).toBeLessThan(0.04);
      const pageWidth = await page.evaluate(() => innerWidth); // (las tablets en horizontal arman la página con 1280 px y la achican)
      expect(box.x >= -1 && box.x + box.width <= pageWidth + 1, `${where}: el meme entra en la pantalla`).toBe(true);
    }
    await context.close();
  }
});

test('el encabezado muestra un reloj digital con la hora al lado de Escritorio Personal', async ({ page }) => {
  await page.goto('/escritorio-personal/');
  const clock = page.locator('header .hud-clock');
  await expect(clock).toBeVisible();
  await expect(clock).toHaveAttribute('datetime', /^\d{2}:\d{2}:\d{2}$/);
  const first = await clock.getAttribute('datetime');
  await expect(clock).not.toHaveAttribute('datetime', first ?? '', { timeout: 2500 });
  const brand = (await page.locator('header .brand').boundingBox())!, box = (await clock.boundingBox())!;
  // Al lado del nombre; en pantallas angostas puede bajar justo abajo.
  expect(box.x > brand.x + brand.width - 1 || box.y >= brand.y + brand.height - 1).toBe(true);
});

test('el reloj del encabezado no cambia de tamaño cuando cambian los números', async ({ page }) => {
  const sizes: { width: number; height: number }[] = [];
  for (const time of ['2026-01-01T11:11:11', '2026-01-01T00:00:00', '2026-01-01T18:48:58', '2026-01-01T21:47:07']) {
    await page.clock.setFixedTime(new Date(time));
    await page.goto('/escritorio-personal/');
    // Con una letra donde el "1" es más angosto que el "8" (como pasa en algunas compus).
    await page.addStyleTag({ content: '.hud-clock{font-family:Inter,sans-serif!important;font-variant-numeric:proportional-nums!important}' });
    const box = (await page.locator('header .hud-clock').boundingBox())!;
    sizes.push({ width: Math.round(box.width * 10) / 10, height: Math.round(box.height * 10) / 10 });
  }
  for (const size of sizes) expect(size).toEqual(sizes[0]);
});

test('el encabezado muestra la fecha de hoy a la derecha del reloj', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-08-22T14:28:37'));
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto('/escritorio-personal/');
  const date = page.locator('header .paper-date');
  await expect(date).toHaveText('Sábado 22 de Agosto 2026');
  await expect(date).toHaveAttribute('datetime', '2026-08-22');
  const clock = (await page.locator('header .hud-clock').boundingBox())!, box = (await date.boundingBox())!;
  expect(box.x).toBeGreaterThan(clock.x + clock.width);
  const exportar = (await page.getByRole('button', { name: 'Exportar' }).boundingBox())!;
  expect(box.x + box.width).toBeLessThan(exportar.x);
});

test('el encabezado queda fijo arriba al bajar en Mi diario, Mis gastos y el calendario', async ({ page }) => {
  for (const route of ['diario', 'gastos', 'calendario']) {
    await page.goto('/escritorio-personal/#/' + route);
    await page.locator('header').first().waitFor();
    // Alto extra adentro de main para que siempre haya lugar para bajar.
    await page.evaluate(() => { const main = document.querySelector('main')!; main.style.paddingBottom = '150vh'; });
    await page.mouse.wheel(0, 400);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    expect(await page.locator('header').first().evaluate(element => element.getBoundingClientRect().top)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('Kombat Football: se abre desde Juegos, se eligen los luchadores como en un juego de pelea, el escenario, y se juega', async ({ page }) => {
  await page.goto('/escritorio-personal/#/juegos');
  await page.getByRole('link', { name: /Kombat Football/ }).click();
  await expect(page.getByRole('heading', { name: 'Kombat Football', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: /contra la máquina/i }).click();
  const mine = page.getByRole('group', { name: 'Tu luchador' }).getByRole('button', { name: 'FROST' });
  await mine.click();
  await expect(page.getByTestId('kf-pick-1')).toHaveText('FROST');
  await mine.click();
  const rival = page.getByRole('group', { name: 'Rival' }).getByRole('button', { name: 'THUNDER' });
  await rival.click(); await rival.click();
  await expect(page.getByTestId('kf-vs-1')).toHaveText('FROST');
  await expect(page.getByTestId('kf-vs-2')).toHaveText('THUNDER');
  await page.getByRole('button', { name: 'Seleccionar escenario ▶' }).click();
  await page.getByRole('button', { name: /Planeta Volcánico/ }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  // el equipo: cuatro del mismo luchador, y la dificultad
  await expect(page.getByRole('heading', { name: 'TU EQUIPO' })).toBeVisible();
  await expect(page.getByTestId('kf-mini-0')).toHaveAttribute('aria-label', /13 círculos/);
  await page.getByRole('group', { name: 'Dificultad' }).getByRole('button', { name: /^Fácil/ }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
  await expect(page.getByText('un toque = pase', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await expect(page.getByTestId('kf-score')).toHaveText('0 - 0');
  await expect(page.getByTestId('kf-side-0')).toContainText('FROST');
  await expect(page.getByTestId('kf-side-1')).toContainText('THUNDER');
  // piedra, papel o tijera: el que gana elige atacar o defender primero
  await expect(page.getByTestId('kp-rps')).toBeVisible({ timeout: 10000 });
  for (const end = Date.now() + 40000; Date.now() < end && await page.getByTestId('kp-rps').isVisible();) {
    if (await page.getByTestId('kp-hand-piedra').isVisible()) await page.keyboard.press('ArrowLeft');
    else if (await page.getByTestId('kp-order-first').isVisible()) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(500);
  }
  await expect(page.getByTestId('kp-rps')).toHaveCount(0);
  await expect(page.getByTestId('kf-poss')).toContainText('ATACA', { timeout: 8000 }); // la cuenta de 30 segundos
  await expect(page.getByTestId('kf-clock')).toContainText('1T');
  await expect(page.getByTestId('kf-clock')).not.toHaveText('1T3:00', { timeout: 8000 });
  // ESPACIO: atacando, un toque = pase; defendiendo, un toque = cambiar de jugador
  type KM = { attack: number; phase: string; players: { id: number; spot: number | null; team: number }[]; teams: { ctrl: number; stats: { passes: number } }[]; ball: { owner: number | null } };
  const km = () => page.evaluate(() => { const m = (window as unknown as { __kfMatch: () => KM }).__kfMatch(); return { attack: m.attack, phase: m.phase, ctrl: m.teams[0].ctrl, passes: m.teams[0].stats.passes, owner: m.ball.owner, spot: m.players[m.teams[0].ctrl].spot, spots: m.players.map(p => p.spot) }; });
  await expect.poll(async () => (await km()).phase, { timeout: 10000 }).toBe('play');
  const s0 = await km();
  await page.keyboard.press('Space');
  // (atacando: hay un pase; defendiendo: cambia el jugador que maneja; si justo terminó el ataque, también vale)
  await expect.poll(async () => { const k = await km(); return k.passes > 0 || k.ctrl !== s0.ctrl || k.phase !== 'play'; }).toBe(true);
  // con el mouse: tocar un círculo libre y el luchador va hacia ahí
  await expect.poll(async () => (await km()).phase, { timeout: 15000 }).toBe('play');
  const pick = await page.evaluate(() => {
    const w = window as unknown as { __kfMatch: () => KM; __kfNodeAt: (i: number) => { x: number; y: number } | null };
    const m = w.__kfMatch(), taken = new Set(m.players.map(p => p.spot));
    for (let i = 0; i < 13; i++) { if (taken.has(i)) continue; const pt = w.__kfNodeAt(i); if (!pt) continue; const el = document.elementFromPoint(pt.x, pt.y) as HTMLElement | null; if (el?.dataset.testid === 'kf-canvas') return { i, pt }; }
    return null;
  });
  if (pick) { // (va de círculo en círculo: con que salte al primero ya está)
    const before = (await km()).spot;
    await page.mouse.click(pick.pt.x, pick.pt.y);
    await expect.poll(async () => { const k = await km(); return k.spot === pick.i || k.spot !== before || k.phase !== 'play'; }).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('kf-clock').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('kf-clock')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await expect(page.getByRole('heading', { name: 'Pausa' })).toHaveCount(0);
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Kombat Football mundial: el cuadro de octavos, la táctica y, si empatan, penales como en Kombat Penales', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/escritorio-personal/#/juegos');
  await page.getByRole('link', { name: /Kombat Football/ }).click();
  await page.getByRole('button', { name: 'Mundial' }).click();
  await expect(page.getByRole('heading', { name: /MUNDIAL: ELEGÍ LOS JUGADORES/ })).toBeVisible();
  const mine = page.getByRole('group', { name: 'Jugadores del mundial' }).getByRole('button', { name: 'FROST' });
  await mine.click(); await mine.click();
  await expect(page.getByTestId('kf-player-1')).toBeVisible();
  await page.getByTestId('kf-start-cup').click();
  await expect(page.getByRole('heading', { name: 'MUNDIAL DE KOMBAT FOOTBALL' })).toBeVisible();
  await expect(page.getByTestId('kf-ladder-next')).toContainText('Octavos de final');
  await expect(page.getByTestId('kf-bracket')).toBeVisible();
  await page.getByRole('button', { name: '¡A jugar! ▶' }).click();
  await expect(page.getByRole('heading', { name: 'TU EQUIPO' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Dificultad' })).toHaveCount(0); // (en el mundial la dificultad sube con cada fase)
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await expect(page.getByTestId('kf-round')).toHaveText('Octavos de final');
  // piedra, papel o tijera para ver quién ataca primero (como en Kombat Penales)
  await expect(page.getByTestId('kp-rps')).toBeVisible({ timeout: 10000 });
  for (const end = Date.now() + 40000; Date.now() < end && await page.getByTestId('kp-rps').isVisible();) {
    if (await page.getByTestId('kp-hand-piedra').isVisible()) await page.keyboard.press('ArrowLeft');
    else if (await page.getByTestId('kp-order-first').isVisible()) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(500);
  }
  await expect(page.getByTestId('kf-clock')).toContainText('3:'); // (cada tiempo dura 3:00)
  // termina empatado: penales (la tanda de Kombat Penales)
  await page.evaluate(() => { const m = (window as unknown as { __kfMatch: () => { half: number; clock: number; teams: { goals: number }[] } }).__kfMatch(); m.half = 2; m.clock = 0.1; m.teams[0].goals = 1; m.teams[1].goals = 1; });
  await expect(page.getByTestId('kf-shootout')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('kp-rps')).toBeVisible({ timeout: 15000 });
  for (const end = Date.now() + 50000; Date.now() < end && await page.getByTestId('kp-rps').isVisible();) {
    if (await page.getByTestId('kp-hand-piedra').isVisible()) await page.keyboard.press('ArrowLeft');
    else if (await page.getByTestId('kp-order-first').isVisible()) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(700);
  }
  await expect(page.getByTestId('kf-pen-aim')).toContainText('ya eligió', { timeout: 10000 }); // la máquina ya eligió apenas sonó el silbato
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.kp-dots[aria-label$="en 1 penales"]')).toHaveCount(1, { timeout: 10000 });
  // la tanda termina (gana el de la izquierda): resultado con los penales y se anota en el cuadro
  await page.evaluate(() => { const m = (window as unknown as { __kfPens: () => { phase: string; phaseT: number; winner: number; kicks: boolean[][]; kick: unknown; death: unknown } }).__kfPens(); m.kicks = [[true, true, true], [false, false, false]]; m.kick = null; m.death = null; m.winner = 0; m.phase = 'end'; m.phaseT = 3; });
  await expect(page.getByTestId('kf-final')).toContainText('1 - 1', { timeout: 10000 });
  await expect(page.getByTestId('kf-final-pens')).toContainText('3 - 0');
  await page.getByRole('button', { name: 'Ver el cuadro ▶' }).click();
  await expect(page.getByTestId('kf-ladder-next')).toContainText('Cuartos de final');
});

test('Kombat Voley: amistoso con rival y estadio elegidos, se saca y se pausa; el mundial con octavos', async ({ page }) => {
  await page.goto('/escritorio-personal/#/juegos');
  await page.getByRole('link', { name: /Kombat Voley/ }).click();
  await expect(page.getByRole('heading', { name: 'Kombat Voley', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Amistoso' }).click();
  const mine = page.getByRole('group', { name: 'Tu jugador' }).getByRole('button', { name: 'FROST' });
  await mine.click(); await mine.click();
  const rival = page.getByRole('group', { name: 'Rival' }).getByRole('button', { name: 'THUNDER' });
  await rival.click(); await rival.click();
  await expect(page.getByTestId('kv-vs-1')).toHaveText('FROST');
  await expect(page.getByTestId('kv-vs-2')).toHaveText('THUNDER');
  await page.getByRole('button', { name: 'Elegir el estadio ▶' }).click();
  await expect(page.getByRole('group', { name: 'Estadio' }).getByRole('button')).toHaveCount(16);
  await page.getByRole('button', { name: /Planeta Volcánico/ }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await expect(page.getByTestId('kv-score')).toHaveText('0 - 0');
  await expect(page.getByTestId('kf-side-0')).toContainText('FROST');
  await expect(page.getByTestId('kf-side-1')).toContainText('THUNDER');
  await expect(page.getByText('Meteorito').first()).toBeVisible();
  await page.waitForTimeout(3000); await page.keyboard.press('v');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.getByRole('button', { name: 'Abandonar' }).click();
  await page.getByRole('button', { name: 'Mundial' }).click();
  // el mundial: se pueden elegir varios jugadores (hasta 4); los cruces se sortean y no se cruzan en octavos
  const cupGrid = page.getByRole('group', { name: 'Jugadores del mundial' });
  await cupGrid.getByRole('button', { name: 'FROST' }).click(); // (ya estaba marcado: un toque lo agrega)
  const second = cupGrid.getByRole('button', { name: 'THUNDER' }); await second.click(); await second.click();
  await expect(page.getByTestId('kv-player-1')).toBeVisible();
  await expect(page.getByTestId('kv-player-2')).toBeVisible();
  await expect(page.getByTestId('kv-cup-players')).toContainText('THUNDER');
  await page.getByTestId('kv-start-cup').click();
  await expect(page.getByRole('heading', { name: 'MUNDIAL DE KOMBAT VOLEY' })).toBeVisible();
  await expect(page.getByTestId('kv-ladder-next')).toContainText('Octavos de final');
  await expect(page.getByTestId('kv-ladder-next')).toHaveText(/JUGADOR (1 · FROST|2 · THUNDER) vs/); // (primero el partido de más arriba del cuadro)
  await expect(page.getByTestId('kv-ladder-next')).toContainText('(CPU)');
  await page.getByRole('button', { name: '¡A jugar! ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
});

test('Kombat Penales: amistoso (rival elegido, piedra papel o tijera), 2 jugadores (primero el que patea) y el mundial', async ({ page }) => {
  test.setTimeout(90000); // (el piedra, papel o tijera puede empatar varias veces)
  await page.goto('/escritorio-personal/#/juegos');
  await page.getByRole('link', { name: /Kombat Penales/ }).click();
  await expect(page.getByRole('heading', { name: 'Kombat Penales', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Amistoso' }).click();
  const mine = page.getByRole('group', { name: 'Tu jugador' }).getByRole('button', { name: 'FROST' });
  await mine.click(); await mine.click();
  // contra la máquina, el usuario elige al rival
  await expect(page.getByRole('heading', { name: 'ELEGÍ AL RIVAL' })).toBeVisible();
  const rival = page.getByRole('group', { name: 'Rival' }).getByRole('button', { name: 'THUNDER' });
  await rival.click(); if (await rival.isVisible()) await rival.click();
  await expect(page.getByTestId('kp-vs-1')).toHaveText('FROST');
  await expect(page.getByTestId('kp-vs-2')).toHaveText('THUNDER');
  await page.getByRole('button', { name: 'Elegir el estadio ▶' }).click();
  await expect(page.getByRole('group', { name: 'Estadio' }).getByRole('button')).toHaveCount(16);
  await page.getByRole('button', { name: /Planeta Volcánico/ }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await page.getByRole('button', { name: '¡A patear!' }).click();
  await expect(page.getByTestId('kp-score')).toHaveText('0 : 0');
  // piedra, papel o tijera hasta que alguien gane; si gano yo, pateo primero
  await expect(page.getByTestId('kp-rps')).toBeVisible({ timeout: 15000 });
  for (const end = Date.now() + 60000; Date.now() < end && await page.getByTestId('kp-rps').isVisible();) {
    if (await page.getByTestId('kp-hand-piedra').isVisible()) await page.keyboard.press('ArrowLeft');
    else if (await page.getByTestId('kp-order-first').isVisible()) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(700);
  }
  await expect(page.getByTestId('kp-rps')).toHaveCount(0, { timeout: 15000 });
  await expect(page.getByTestId('kp-aim')).toHaveCount(0); // sin el cartel de elegir
  await expect(page.getByTestId('kp-aim-title')).toContainText('ya eligió', { timeout: 8000 });
  await expect(page.getByTestId('kp-fx')).toContainText('Fuego');
  await page.keyboard.press('ArrowUp'); // ↑ = arriba al medio
  await expect(page.locator('.kp-dots[aria-label$="en 1 penales"]')).toHaveCount(1, { timeout: 10000 });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.getByRole('button', { name: 'Abandonar' }).click();
  await page.getByRole('button', { name: '2 Jugadores' }).click();
  const a = page.getByRole('group', { name: 'Tu jugador' }).getByRole('button', { name: 'TOXIC' }); await a.click(); await a.click();
  const b = page.getByRole('group', { name: 'Rival' }).getByRole('button', { name: 'CYBER' }); await b.click();
  if (await b.isVisible()) await b.click(); // (si CYBER ya estaba marcado, el primer toque ya lo eligió)
  await page.getByRole('button', { name: 'Elegir el estadio ▶' }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await page.getByRole('button', { name: '¡A patear!' }).click();
  // piedra, papel o tijera: primero uno y después el otro; papel le gana a piedra
  await expect(page.getByTestId('kp-rps-title')).toContainText('JUGADOR 1 · TOXIC', { timeout: 15000 });
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('kp-rps-title')).toContainText('JUGADOR 2 · CYBER');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('kp-rps-title')).toContainText('¡Ganó JUGADOR 2', { timeout: 6000 });
  await page.getByTestId('kp-order-first').click();
  // en cada penal elige primero el que patea y después el arquero
  await expect(page.getByTestId('kp-aim-title')).toContainText('JUGADOR 2 · CYBER: ⚽', { timeout: 8000 });
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('kp-aim-title')).toContainText('JUGADOR 1 · TOXIC: 🧤');
  await page.keyboard.press('ArrowDown'); // mismo lugar: ataja
  await expect(page.getByTestId('kp-dots-1')).toHaveAttribute('aria-label', '0 goles en 1 penales', { timeout: 10000 });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Abandonar' }).click();
  await page.getByRole('button', { name: 'Mundial' }).click();
  // el mundial: se pueden elegir varios jugadores (hasta 4); los cruces se sortean y no se cruzan en octavos
  const cupGrid = page.getByRole('group', { name: 'Jugadores del mundial' });
  const me = cupGrid.getByRole('button', { name: 'FROST' });
  await me.click(); if (!(await page.getByTestId('kp-player-1').count())) await me.click();
  const second = cupGrid.getByRole('button', { name: 'CYBER' }); await second.click(); await second.click();
  await expect(page.getByTestId('kp-player-2')).toBeVisible();
  await page.getByTestId('kp-start-cup').click();
  await expect(page.getByRole('heading', { name: 'MUNDIAL DE KOMBAT PENALES' })).toBeVisible();
  await expect(page.getByTestId('kp-ladder-next')).toContainText('Octavos de final');
  await expect(page.getByTestId('kp-ladder-next')).toHaveText(/JUGADOR (1 · FROST|2 · CYBER) vs .*\(CPU\)/); // (primero el partido de más arriba del cuadro)
  await page.getByRole('button', { name: '¡A patear! ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
});

test('Vampyrium (el viejo, fuera de la lista pero guardado): se abre por su dirección, corre el tiempo, ataca, abre el cartel de armas y se pausa', async ({ page }) => {
  await page.goto('/escritorio-personal/#/juegos/vampyrium');
  await expect(page.getByRole('heading', { name: 'Vampyrium', level: 1 })).toBeVisible();
  // Los 10 niveles: solo se abren los que ya se ganaron (al principio, solo el 1)
  const levels = page.getByRole('group', { name: 'Elegir nivel' }).getByRole('button');
  await expect(levels).toHaveCount(10);
  const testMode = await page.locator('[data-vamp-test]').count() > 0; // (en modo test están todos abiertos)
  if (!testMode) await expect(levels.nth(1)).toBeDisabled();
  await page.evaluate(() => localStorage.setItem('escritorio-personal-juegos:vampyrium-nivel', '3')); // (como si hubiera ganado el 1 y el 2)
  await page.reload();
  if (!testMode) await expect(levels.nth(3)).toBeDisabled();
  await levels.nth(2).click();
  await expect(page.getByRole('button', { name: 'Jugar · Nivel 3' })).toBeVisible();
  await levels.nth(1).click();
  // Todo está en el menú: la historia, la meta, los rivales con su vida y las armas (en el nivel 2 aparece la ballesta)
  await expect(page.getByText('Las cloacas', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('Juntá 20 estrellas doradas', { exact: false })).toBeVisible(); // la meta del nivel 2
  await expect(page.getByRole('region', { name: 'Rivales' })).toContainText('Vampiro gigante');
  await expect(page.getByRole('region', { name: 'Armas disponibles' })).toContainText('Nueva');
  await page.getByRole('button', { name: 'Jugar · Nivel 2' }).click();
  // después, el cartel con los vampiros del nivel (con su vida) y las armas (la ballesta es nueva)
  await expect(page.getByRole('list', { name: 'Vampiros del nivel' })).toContainText('Vampiro gigante');
  await expect(page.getByRole('list', { name: 'Vampiros del nivel' })).toContainText('de vida');
  await expect(page.getByRole('list', { name: 'Armas del nivel' })).toContainText('Ballesta');
  await page.getByRole('button', { name: /A cazar/ }).click();
  await expect(page.getByTestId('vamp-total')).toContainText('/20');
  await expect(page.getByTestId('vamp-time')).not.toHaveText('0:00', { timeout: 5000 });
  // la barra de vida de arriba: 100 puntos
  await expect(page.getByTestId('vamp-hp')).toHaveText(/^\d+\/100$/);
  await expect(page.getByTestId('vamp-ammo')).toHaveText('20'); // flechas de la ballesta
  // Manteniendo espacio 2 segundos: el cartel con las armas (el juego en pausa); se elige la ballesta y se dispara una flecha.
  await page.keyboard.down(' '); await page.waitForTimeout(2600); await page.keyboard.up(' ');
  await expect(page.getByRole('dialog', { name: 'Armas' })).toBeVisible();
  await expect(page.getByText('Juego en pausa')).toBeVisible();
  await page.keyboard.press('ArrowDown'); await page.keyboard.press(' ');
  await expect(page.getByRole('dialog', { name: 'Armas' })).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.keyboard.press(' ');
  await expect(page.getByTestId('vamp-ammo')).toHaveText('19');
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Volver al Menú' })).toBeVisible();
  const paused = await page.getByTestId('vamp-time').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('vamp-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', level: 1 })).toBeVisible();
});

test('Land of Warriors: se elige civilización en la imagen, se ve su lámina, se inicia, se juega y se pausa', async ({ page }) => {
  await page.goto('/escritorio-personal/#/juegos');
  await page.getByRole('link', { name: /Land of Warriors/ }).click();
  await expect(page.getByRole('heading', { name: 'Land of Warriors', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: /Iniciar/ }).click(); // el póster
  await expect(page.getByLabel('Las 10 civilizaciones')).toBeVisible();
  await page.getByRole('group', { name: 'Dificultad' }).getByRole('button', { name: 'Fácil', exact: true }).click();
  await page.getByRole('button', { name: 'Clanes Enanos' }).click();
  await page.getByRole('button', { name: '¡VER!', exact: true }).click();
  await expect(page.getByRole('region', { name: /Clanes Enanos: unidades/ })).toBeVisible(); // el informe a pantalla completa
  await page.getByRole('button', { name: 'Resumen', exact: true }).click();
  await expect(page.getByText('Muralla de Hierro', { exact: false }).first()).toBeVisible();
  await page.getByRole('button', { name: /Elegir escenario/ }).click();
  await page.getByRole('group', { name: 'Elegir escenario' }).getByRole('button').first().click();
  await page.getByRole('button', { name: /Iniciar/ }).click();
  await expect(page.getByTestId('land-stone')).toHaveText('500', { timeout: 15000 });
  await expect(page.getByRole('img', { name: /Partida en La Grieta Corrupta/ })).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Elegir todo el ejército' }).click();
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Seguir' }).click();
  await expect(page.getByRole('heading', { name: 'Pausa' })).toHaveCount(0);
});

test('Tiro al Blanco 2.050: dos jugadores eligen personaje y arma, corre la ronda, se dispara, se recarga, se pausa y gana el que más puntos hace', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/escritorio-personal/#/juegos/tiro'); // ya no está en la lista (lo reemplazó Tiro al Blanco 2050), pero la dirección sigue
  await expect(page.getByRole('heading', { name: /TIRO AL BLANCO/, level: 1 })).toBeVisible();
  await page.getByRole('button', { name: '2 jugadores' }).click();
  await page.getByRole('button', { name: 'Estación Mag-Lev Línea 9' }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await page.getByRole('button', { name: /Kira Vex/ }).click();
  await page.getByRole('button', { name: /^Rifle/ }).click();
  await expect(page.getByRole('button', { name: /Kira Vex/ })).toBeDisabled(); // el jugador 2 elige otro personaje
  await page.getByRole('button', { name: /Nova Kimura/ }).click();
  await page.getByRole('button', { name: /^Escopeta/ }).click();
  await expect(page.getByRole('heading', { name: 'TURNO DE JUGADOR 1' })).toBeVisible();
  await page.getByRole('button', { name: '¡Listo! ▶' }).click();
  await expect(page.getByTestId('tiro-time')).toHaveText('3:00');
  await expect(page.getByTestId('tiro-time')).not.toHaveText('3:00', { timeout: 10000 }); // después del 3, 2, 1
  await expect(page.getByTestId('tiro-ammo')).toHaveText('10 / 30');
  await page.locator('.tiro-stage canvas').click({ position: { x: 40, y: 40 } });
  await expect(page.getByTestId('tiro-ammo')).toHaveText('9 / 30');
  await page.keyboard.press('r');
  await expect(page.getByTestId('tiro-ammo')).toHaveText('10 / 29', { timeout: 6000 });
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('tiro-time').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('tiro-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  // Termina la ronda de cada jugador
  await page.evaluate(() => { const g = (window as unknown as { __tiro: () => { time: number; score: number } }).__tiro(); g.time = 179.9; g.score = 500; });
  await expect(page.getByTestId('tiro-final')).toContainText('puntos');
  await page.getByRole('button', { name: 'Turno de JUGADOR 2 ▶' }).click();
  await page.getByRole('button', { name: '¡Listo! ▶' }).click();
  await expect(page.getByTestId('tiro-time')).toBeVisible();
  await page.evaluate(() => { const g = (window as unknown as { __tiro: () => { time: number; score: number } }).__tiro(); g.time = 179.9; g.score = 900; });
  await page.getByRole('button', { name: 'Ver resultados ▶' }).click();
  await expect(page.getByRole('heading', { name: /GANÓ JUGADOR 2/ })).toBeVisible();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Tiro al Blanco 2050 (el de Codex) abre desde la lista de juegos', async ({ page }) => {
  await page.goto('/escritorio-personal/#/juegos');
  await page.getByRole('link', { name: /Tiro al Blanco 2050/ }).click();
  await expect(page.getByRole('heading', { name: /Tiro al Blanco/, level: 1 })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Soldados' })).toBeVisible();
});

test('Tiro al Blanco 2050: soldado y armas, instructivo, las tres pruebas con su informe y el resultado final', async ({ page }) => {
  test.setTimeout(60000);
  const finish = () => page.evaluate(() => (window as unknown as { __tiro2050Finish: () => void }).__tiro2050Finish());
  const nextPass = () => page.evaluate(() => (window as unknown as { __tiro2050Pass: () => void }).__tiro2050Pass());
  await page.goto('/escritorio-personal/#/juegos/tiro-al-blanco-2050');
  await expect(page.getByRole('heading', { name: 'Elegí tu soldado y sus armas' })).toBeVisible();
  await page.getByRole('button', { name: /Nova/ }).click();
  await page.getByLabel('Arma principal').selectOption({ label: 'Escopeta' });
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'La competencia' })).toBeVisible();
  await expect(page.getByText('Primera prueba')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Primera prueba: Aliens' })).toBeVisible();
  await page.getByRole('button', { name: 'Puente de mando' }).click();
  await page.getByRole('button', { name: 'Iniciar' }).click();
  await expect(page.getByLabel('Tiempo restante')).toBeVisible();
  await page.keyboard.press('p');
  await expect(page.getByText('Apretá P para seguir')).toBeVisible();
  const pausedClock = await page.getByLabel('Tiempo restante').textContent();
  await page.waitForTimeout(1300);
  await expect(page.getByLabel('Tiempo restante')).toHaveText(pausedClock ?? '');
  await page.keyboard.press('p');
  await expect(page.getByText('Apretá P para seguir')).toBeHidden();
  await finish();
  await expect(page.getByRole('heading', { name: 'Aliens' })).toBeVisible();
  await expect(page.getByText('Rehenes y civiles heridos')).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente prueba' }).click();
  await expect(page.getByRole('heading', { name: 'Segunda prueba: Platos' })).toBeVisible();
  await page.getByRole('button', { name: 'Estadio de fútbol' }).click();
  await expect(page.getByRole('button', { name: 'Estadio de fútbol' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Azul' }).click();
  await page.getByRole('button', { name: 'Iniciar' }).click();
  await finish();
  await expect(page.getByText('Platos destruidos')).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente prueba' }).click();
  await expect(page.getByRole('heading', { name: 'Tercera prueba: Target' })).toBeVisible();
  await page.getByRole('button', { name: 'Iniciar' }).click();
  await expect(page.getByLabel('Distancia del blanco')).toHaveText('1/10');
  await expect(page.getByLabel('Tiempo restante')).toHaveText(/^(3:00|2:59)$/);
  // Target dura 3 minutos: las pasadas siguen solas (ida y vuelta) hasta que se termina el tiempo.
  for (const [round, distance] of [['Pasada 2', '10/10'], ['Pasada 3', '1/10'], ['Pasada 4', '10/10'], ['Pasada 5', '1/10'], ['Pasada 6', '10/10']]) {
    await nextPass();
    await expect(page.getByText(round)).toBeVisible();
    await expect(page.getByLabel('Distancia del blanco')).toHaveText(distance);
  }
  await finish();
  await page.getByRole('button', { name: 'Resultado Final' }).click();
  await expect(page.getByRole('heading', { name: 'Resultado Final' })).toBeVisible();
  await expect(page.getByTestId('tiro2050-rating')).toContainText('Muy malo');
  await page.getByRole('button', { name: 'Nueva partida' }).click();
  await expect(page.getByRole('heading', { name: 'Elegí tu soldado y sus armas' })).toBeVisible();
});
