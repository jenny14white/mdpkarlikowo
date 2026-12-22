import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';

import {
  Tags,
  Tag,
  Plus,
  Search,
  Pencil,
  Archive,
  ArchiveRestore,
  Package,
  AlertCircle,
  AlertTriangle,
  Check,
  Save,
  X,
  Loader2,
  Info,
  RotateCcw,
} from 'lucide-react';

import type { UseEquipmentReturn } from '../../hooks/useEquipment';

import {
  type EquipmentCategory,
  type EquipmentCategoryFormValues,
  type EquipmentFormErrors,
  EQUIPMENT_CATEGORY_COLORS,
  EQUIPMENT_LIMITS,
  createEquipmentCategoryForm,
  equipmentCategoryToForm,
  validateEquipmentCategoryForm,
  normalizeEquipmentSearch,
  formatEquipmentTimestamp,
} from '../../types/equipment';

import './EquipmentCategories.css';

interface Props {
  h: UseEquipmentReturn;
  panel?: boolean;
}

type CategoryFilter = 'all' | 'active' | 'archived';

function CategoryCard({
  h,
  category,
}: {
  h: UseEquipmentReturn;
  category: EquipmentCategory;
}) {
  const [confirmStatus, setConfirmStatus] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState('');

  const busy = h.busy || submitting;

  const items = h.items.filter((item) => item.categoryId === category.id);

  const activeItems = items.filter((item) => item.status === 'active');

  const archivedItems = items.filter((item) => item.status === 'archived');

  const active = category.status === 'active';

  const canArchive = active && activeItems.length === 0;

  const handleStatusChange = async () => {
    if (busy || !h.canManageCategories || (active && !canArchive)) {
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      if (active) {
        await h.archiveCategory(category.id);
      } else {
        await h.restoreCategory(category.id);
      }

      setConfirmStatus(false);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Nie udało się zmienić statusu kategorii.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <article
      className={['equipment-category-card', active ? '' : 'is-archived']
        .filter(Boolean)
        .join(' ')}
    >
      <div className="equipment-category-card-header">
        <div
          className="equipment-category-card-icon"
          style={{
            color: category.color,
            backgroundColor: `${category.color}15`,
            borderColor: `${category.color}35`,
          }}
        >
          <Tag size={24} />
        </div>

        <div className="equipment-category-card-title">
          <h3>{category.name}</h3>

          <span
            className={[
              'equipment-category-status',
              active ? 'is-active' : 'is-archived',
            ].join(' ')}
          >
            {active ? 'Aktywna' : 'Archiwalna'}
          </span>
        </div>
      </div>

      <p className="equipment-category-description">
        {category.description || 'Nie dodano opisu kategorii.'}
      </p>

      <div className="equipment-category-card-statistics">
        <div>
          <span>Przedmioty</span>
          <strong>{items.length}</strong>
        </div>

        <div>
          <span>Aktywne</span>

          <strong className="is-green">{activeItems.length}</strong>
        </div>

        <div>
          <span>Archiwalne</span>

          <strong className="is-muted">{archivedItems.length}</strong>
        </div>
      </div>

      <div className="equipment-category-card-information">
        <div>
          <span>Kolor kategorii</span>

          <strong>
            <span
              className="equipment-category-color-dot"
              style={{
                backgroundColor: category.color,
              }}
            />

            {category.color.toUpperCase()}
          </strong>
        </div>

        <div>
          <span>Kolejność</span>
          <strong>{category.order}</strong>
        </div>
      </div>

      {h.canManageCategories && (
        <div className="equipment-category-card-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => h.startEditCategory(category.id)}
            disabled={busy}
          >
            <Pencil size={15} />
            Edytuj
          </button>

          <button
            type="button"
            className={[
              'btn',
              'btn-secondary',
              active
                ? 'equipment-category-archive-button'
                : 'equipment-category-restore-button',
            ].join(' ')}
            onClick={() => {
              setConfirmStatus(true);
              setError('');
            }}
            disabled={busy || (active && !canArchive)}
            title={
              active && !canArchive
                ? 'Kategoria zawiera aktywne przedmioty'
                : undefined
            }
          >
            {active ? <Archive size={15} /> : <ArchiveRestore size={15} />}

            {active ? 'Archiwizuj' : 'Przywróć'}
          </button>
        </div>
      )}

      {h.canManageCategories && active && !canArchive && (
        <div className="equipment-category-card-help">
          <Info size={14} />

          <span>
            Przed archiwizacją kategorii przenieś lub archiwizuj jej aktywne
            przedmioty.
          </span>
        </div>
      )}

      {confirmStatus && (
        <div className="equipment-category-confirm">
          <div className="equipment-category-notice is-warning">
            <AlertTriangle size={19} />

            <div>
              <strong>
                {active ? 'Archiwizacja kategorii' : 'Przywrócenie kategorii'}
              </strong>

              <p>
                {active
                  ? 'Kategoria nie będzie dostępna podczas tworzenia nowych przedmiotów. Dotychczasowa historia pozostanie zachowana.'
                  : 'Kategoria ponownie będzie dostępna podczas tworzenia i edycji wyposażenia.'}
              </p>
            </div>
          </div>

          <div className="equipment-category-confirm-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setConfirmStatus(false)}
              disabled={busy}
            >
              Anuluj
            </button>

            <button
              type="button"
              className={active ? 'btn btn-danger' : 'btn btn-primary'}
              onClick={() => void handleStatusChange()}
              disabled={busy || (active && !canArchive)}
            >
              {submitting ? (
                <Loader2 size={15} className="equipment-category-spin" />
              ) : (
                <Check size={15} />
              )}
              Potwierdź
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="equipment-category-notice is-danger" role="alert">
          <AlertCircle size={17} />
          <p>{error}</p>
        </div>
      )}
    </article>
  );
}

function CategoriesList({ h }: Props) {
  const [search, setSearch] = useState('');

  const [status, setStatus] = useState<CategoryFilter>('active');

  const [initializing, setInitializing] = useState(false);

  const [error, setError] = useState('');

  const busy = h.busy || initializing;

  const categories = useMemo(() => {
    const query = normalizeEquipmentSearch(search.trim());

    const tokens = query.split(/\s+/).filter(Boolean);

    return [...h.categories]
      .filter((category) => {
        if (status !== 'all' && category.status !== status) {
          return false;
        }

        const text = normalizeEquipmentSearch(
          [category.name, category.description].join(' ')
        );

        return tokens.every((token) => text.includes(token));
      })
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'pl'));
  }, [h.categories, search, status]);

  const handleInitialize = async () => {
    if (busy || !h.canManageCategories || h.categories.length > 0) {
      return;
    }

    setInitializing(true);
    setError('');

    try {
      await h.initializeCategories();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Nie udało się utworzyć domyślnych kategorii.'
      );
    } finally {
      setInitializing(false);
    }
  };

  return (
    <div className="equipment-categories">
      <div className="equipment-categories-card">
        <div className="equipment-categories-heading">
          <div className="equipment-categories-heading-icon">
            <Tags size={24} />
          </div>

          <div className="equipment-categories-heading-text">
            <h2>Kategorie wyposażenia</h2>

            <p>
              Organizuj wyposażenie jednostki według rodzaju i przeznaczenia.
            </p>
          </div>

          {h.canManageCategories && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={h.startCreateCategory}
              disabled={busy}
            >
              <Plus size={17} />
              Dodaj kategorię
            </button>
          )}
        </div>

        <div className="equipment-categories-statistics">
          <div>
            <div className="equipment-categories-stat-icon">
              <Tags size={21} />
            </div>

            <div>
              <span>Wszystkie kategorie</span>
              <strong>{h.categories.length}</strong>
            </div>
          </div>

          <div>
            <div className="equipment-categories-stat-icon is-green">
              <Check size={21} />
            </div>

            <div>
              <span>Aktywne kategorie</span>

              <strong>{h.activeCategories.length}</strong>
            </div>
          </div>

          <div>
            <div className="equipment-categories-stat-icon is-muted">
              <Archive size={21} />
            </div>

            <div>
              <span>Archiwalne kategorie</span>

              <strong>
                {
                  h.categories.filter(
                    (category) => category.status === 'archived'
                  ).length
                }
              </strong>
            </div>
          </div>
        </div>

        <div className="equipment-categories-toolbar">
          <div className="equipment-categories-search">
            <Search size={18} />

            <input
              type="search"
              value={search}
              placeholder="Szukaj kategorii..."
              onChange={(event) => setSearch(event.target.value)}
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Wyczyść wyszukiwanie"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="equipment-categories-filters">
            <select
              value={status}
              aria-label="Status kategorii"
              onChange={(event) =>
                setStatus(event.target.value as CategoryFilter)
              }
            >
              <option value="all">Wszystkie kategorie</option>

              <option value="active">Aktywne kategorie</option>

              <option value="archived">Archiwalne kategorie</option>
            </select>

            {(search || status !== 'active') && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSearch('');
                  setStatus('active');
                }}
              >
                <RotateCcw size={16} />
                Wyczyść
              </button>
            )}
          </div>
        </div>

        {h.categories.length === 0 ? (
          <div className="equipment-categories-empty">
            <Tags size={42} />

            <h3>Nie utworzono kategorii</h3>

            <p>
              Dodaj własne kategorie lub skorzystaj z gotowego zestawu kategorii
              wyposażenia jednostki.
            </p>

            {h.canManageCategories && (
              <div className="equipment-categories-empty-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void handleInitialize()}
                  disabled={busy}
                >
                  {initializing ? (
                    <Loader2 size={17} className="equipment-category-spin" />
                  ) : (
                    <Tags size={17} />
                  )}
                  Utwórz domyślne kategorie
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={h.startCreateCategory}
                  disabled={busy}
                >
                  <Plus size={17} />
                  Dodaj kategorię
                </button>
              </div>
            )}
          </div>
        ) : categories.length === 0 ? (
          <div className="equipment-categories-empty">
            <Search size={38} />

            <h3>Nie znaleziono kategorii</h3>

            <p>
              Zmień kryteria wyszukiwania lub wybierz inny status kategorii.
            </p>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearch('');
                setStatus('all');
              }}
            >
              <RotateCcw size={16} />
              Pokaż wszystkie kategorie
            </button>
          </div>
        ) : (
          <div className="equipment-categories-grid">
            {categories.map((category) => (
              <CategoryCard key={category.id} h={h} category={category} />
            ))}
          </div>
        )}

        {error && (
          <div className="equipment-category-notice is-danger" role="alert">
            <AlertCircle size={19} />
            <p>{error}</p>
          </div>
        )}

        {h.categories.length > 0 && (
          <div className="equipment-categories-footer">
            <span>
              Wyświetlono {categories.length} z {h.categories.length} kategorii
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function CategoryForm({ h }: Props) {
  const editing = h.panelMode === 'editCategory';

  const category = editing ? h.selectedCategory : null;

  const [values, setValues] = useState<EquipmentCategoryFormValues>(() => {
    if (category) {
      return equipmentCategoryToForm(category);
    }

    const initial = createEquipmentCategoryForm();

    const maxOrder = h.categories.reduce(
      (max, entry) => Math.max(max, entry.order),
      0
    );

    return {
      ...initial,
      order: Math.min(maxOrder + 10, EQUIPMENT_LIMITS.categoryOrder),
    };
  });

  const [errors, setErrors] = useState<EquipmentFormErrors>({});

  const [submitError, setSubmitError] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const busy = h.busy || submitting;

  const validColor = /^#[0-9a-fA-F]{6}$/.test(values.color);

  const previewColor = validColor ? values.color : '#9299a3';

  const updateValues = (changes: Partial<EquipmentCategoryFormValues>) => {
    setValues((current) => ({
      ...current,
      ...changes,
    }));

    setErrors((current) => {
      const next = { ...current };

      Object.keys(changes).forEach((key) => {
        delete next[key];
      });

      return next;
    });

    setSubmitError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (busy || !h.canManageCategories || (editing && !category)) {
      return;
    }

    const payload: EquipmentCategoryFormValues = {
      ...values,
      name: values.name.trim(),
      description: values.description.trim(),
      color: values.color.trim().toLowerCase(),
    };

    const validation = validateEquipmentCategoryForm(
      payload,
      h.categories,
      category?.id || ''
    );

    setErrors(validation.errors);

    if (!validation.valid) {
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    try {
      if (editing && category) {
        await h.submitCategoryEdit(category.id, payload);
      } else {
        await h.submitCategory(payload);
      }
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Nie udało się zapisać kategorii.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!h.canManageCategories || (editing && !category)) {
    return (
      <div className="equipment-categories-empty">
        <AlertCircle size={34} />

        <h3>Operacja niedostępna</h3>

        <p>Nie wybrano kategorii lub nie posiadasz wymaganych uprawnień.</p>
      </div>
    );
  }

  return (
    <form
      className="equipment-category-form"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="equipment-category-form-intro">
        <div className="equipment-category-form-intro-icon">
          {editing ? <Pencil size={24} /> : <Tags size={24} />}
        </div>

        <div>
          <h3>{editing ? 'Edytuj kategorię' : 'Nowa kategoria wyposażenia'}</h3>

          <p>
            {editing
              ? 'Zmień nazwę, opis, kolor lub kolejność kategorii.'
              : 'Utwórz kategorię do organizowania wyposażenia jednostki.'}
          </p>
        </div>
      </div>

      <fieldset className="equipment-category-fieldset" disabled={busy}>
        <section className="equipment-category-form-section">
          <h3>Podstawowe informacje</h3>

          <div className="equipment-category-form-section-content">
            <label className="equipment-category-field">
              <span>
                Nazwa kategorii
                <span className="equipment-category-required">*</span>
              </span>

              <input
                type="text"
                value={values.name}
                maxLength={EQUIPMENT_LIMITS.name}
                placeholder="Np. Umundurowanie"
                className={errors.name ? 'is-invalid' : ''}
                onChange={(event) =>
                  updateValues({
                    name: event.target.value,
                  })
                }
              />

              {errors.name && (
                <span className="equipment-category-field-error">
                  {errors.name}
                </span>
              )}
            </label>

            <label className="equipment-category-field">
              <span>Opis kategorii</span>

              <textarea
                rows={5}
                value={values.description}
                maxLength={EQUIPMENT_LIMITS.description}
                placeholder="Opisz przeznaczenie kategorii..."
                className={errors.description ? 'is-invalid' : ''}
                onChange={(event) =>
                  updateValues({
                    description: event.target.value,
                  })
                }
              />

              <span className="equipment-category-character-count">
                {values.description.length}/{EQUIPMENT_LIMITS.description}
              </span>

              {errors.description && (
                <span className="equipment-category-field-error">
                  {errors.description}
                </span>
              )}
            </label>

            <label className="equipment-category-field">
              <span>
                Kolejność wyświetlania
                <span className="equipment-category-required">*</span>
              </span>

              <input
                type="number"
                min={0}
                max={EQUIPMENT_LIMITS.categoryOrder}
                step={1}
                value={Number.isFinite(values.order) ? values.order : ''}
                className={errors.order ? 'is-invalid' : ''}
                onChange={(event) =>
                  updateValues({
                    order:
                      event.target.value === ''
                        ? Number.NaN
                        : Number(event.target.value),
                  })
                }
              />

              <span className="equipment-category-field-help">
                Kategorie z niższą wartością wyświetlane są wcześniej.
              </span>

              {errors.order && (
                <span className="equipment-category-field-error">
                  {errors.order}
                </span>
              )}
            </label>
          </div>
        </section>

        <section className="equipment-category-form-section">
          <h3>Kolor kategorii</h3>

          <div className="equipment-category-form-section-content">
            <div className="equipment-category-color-palette">
              {EQUIPMENT_CATEGORY_COLORS.map((color) => {
                const selected =
                  values.color.toLowerCase() === color.toLowerCase();

                return (
                  <button
                    key={color}
                    type="button"
                    className={[
                      'equipment-category-color-option',
                      selected ? 'is-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={{
                      backgroundColor: color,
                    }}
                    onClick={() => updateValues({ color })}
                    aria-label={`Wybierz kolor ${color}`}
                    aria-pressed={selected}
                    title={color.toUpperCase()}
                  >
                    {selected && <Check size={19} />}
                  </button>
                );
              })}
            </div>

            <label className="equipment-category-field">
              <span>Własny kolor</span>

              <div className="equipment-category-custom-color">
                <input
                  type="color"
                  value={previewColor}
                  onChange={(event) =>
                    updateValues({
                      color: event.target.value,
                    })
                  }
                  aria-label="Wybierz własny kolor"
                />

                <input
                  type="text"
                  value={values.color}
                  maxLength={7}
                  placeholder="#FF3028"
                  className={errors.color ? 'is-invalid' : ''}
                  onChange={(event) =>
                    updateValues({
                      color: event.target.value,
                    })
                  }
                />
              </div>

              {errors.color && (
                <span className="equipment-category-field-error">
                  {errors.color}
                </span>
              )}
            </label>
          </div>
        </section>

        <section className="equipment-category-form-section">
          <h3>Podgląd kategorii</h3>

          <div className="equipment-category-form-section-content">
            <div className="equipment-category-preview">
              <div
                className="equipment-category-preview-icon"
                style={{
                  color: previewColor,
                  backgroundColor: `${previewColor}15`,
                  borderColor: `${previewColor}35`,
                }}
              >
                <Tag size={25} />
              </div>

              <div>
                <strong>{values.name.trim() || 'Nazwa kategorii'}</strong>

                <p>
                  {values.description.trim() || 'Opis kategorii wyposażenia'}
                </p>
              </div>
            </div>

            <div className="equipment-category-preview-label">
              <Package size={17} />

              <span>Przykładowy przedmiot</span>

              <span
                className="equipment-category-preview-badge"
                style={{
                  color: previewColor,
                  backgroundColor: `${previewColor}12`,
                  borderColor: `${previewColor}30`,
                }}
              >
                <span
                  style={{
                    backgroundColor: previewColor,
                  }}
                />

                {values.name.trim() || 'Kategoria'}
              </span>
            </div>
          </div>
        </section>
      </fieldset>

      {editing && category && (
        <section className="equipment-category-form-section">
          <h3>Informacje systemowe</h3>

          <div className="equipment-category-form-section-content">
            <div className="equipment-category-system-info">
              <div>
                <span>Utworzył</span>

                <strong>{category.createdByName}</strong>
              </div>

              <div>
                <span>Data utworzenia</span>

                <strong>{formatEquipmentTimestamp(category.createdAt)}</strong>
              </div>

              <div>
                <span>Ostatnio edytował</span>

                <strong>{category.updatedByName || '—'}</strong>
              </div>

              <div>
                <span>Ostatnia edycja</span>

                <strong>
                  {category.updatedAt
                    ? formatEquipmentTimestamp(category.updatedAt)
                    : '—'}
                </strong>
              </div>
            </div>
          </div>
        </section>
      )}

      {Object.keys(errors).length > 0 && (
        <div className="equipment-category-notice is-danger" role="alert">
          <AlertCircle size={19} />

          <p>Sprawdź oznaczone pola przed zapisaniem kategorii.</p>
        </div>
      )}

      {submitError && (
        <div className="equipment-category-notice is-danger" role="alert">
          <AlertCircle size={19} />
          <p>{submitError}</p>
        </div>
      )}

      <div className="equipment-category-form-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={h.closePanel}
          disabled={busy}
        >
          <X size={17} />
          Anuluj
        </button>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={busy || !h.dataReady}
        >
          {busy ? (
            <Loader2 size={17} className="equipment-category-spin" />
          ) : (
            <Save size={17} />
          )}

          {busy
            ? 'Zapisywanie...'
            : editing
            ? 'Zapisz zmiany'
            : 'Dodaj kategorię'}
        </button>
      </div>
    </form>
  );
}

export default function EquipmentCategories({ h, panel = false }: Props) {
  if (!panel) {
    return <CategoriesList h={h} />;
  }

  if (h.panelMode === 'createCategory' || h.panelMode === 'editCategory') {
    return (
      <CategoryForm
        key={`${h.panelMode}-${h.selectedCategory?.id || ''}`}
        h={h}
      />
    );
  }

  return null;
}
