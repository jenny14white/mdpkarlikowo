import { useEffect, useRef, useState, useMemo } from 'react';
import {
  Download,
  Printer,
  Eye,
  X,
  FileText,
  Settings2,
  ListChecks,
  Loader2,
} from 'lucide-react';
import { ExportFormats } from './EquipmentExport';
import {
  type EquipmentExportFormat,
  type EquipmentStockItem,
  formatEquipmentDate,
  getEquipmentDate,
  normalizeEquipmentSearch,
} from '../../types/equipment';
import {
  createPdf,
  exportCsv,
  exportExcel,
  createFileName,
  LOGO_PATH,
} from '../../services/equipmentExportService';
import {
  stockNames,
  buildWarehouseReport,
  initialFields,
  stockFields,
  type StockScope,
} from '../../services/warehouseReport';
import './EquipmentWarehouseExport.css';

type PreviewFile = Awaited<ReturnType<typeof createPdf>>;

async function pdfEngine() {
  const [engine, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  engine.GlobalWorkerOptions.workerSrc = worker.default;
  return engine;
}

async function printWarehouse(build: () => Promise<PreviewFile>) {
  const popup = window.open('', '_blank');
  if (!popup)
    throw new Error('Zezwól na otwieranie okna wydruku albo pobierz PDF.');
  popup.opener = null;
  const page = popup.document;
  const status = page.createElement('p');
  page.body.append(status);
  status.textContent = 'Przygotowywanie wydruku…';
  let task: import('pdfjs-dist').PDFDocumentLoadingTask | undefined;
  try {
    const [pdf, engine] = await Promise.all([build(), pdfEngine()]);
    page.title = 'Magazyn wyposażenia';
    const style = page.createElement('style');
    const landscape =
      pdf.internal.pageSize.getWidth() > pdf.internal.pageSize.getHeight();
    style.textContent =
      '@page{size:A4 ' +
      (landscape ? 'landscape' : 'portrait') +
      ';margin:0}body{margin:0;background:#333;color:white;font:16px sans-serif;text-align:center}img{display:block;width:100%;max-width:1100px;margin:12px auto}button{padding:10px 24px;margin:12px}@media print{body{background:white}p,button{display:none}img{margin:0 auto;width:99%;max-width:none;break-after:page;break-inside:avoid}img:last-child{break-after:auto}}';
    page.head.append(style);
    task = engine.getDocument({
      data: pdf.output('arraybuffer'),
      isEvalSupported: false,
    });
    const doc = await task.promise;
    const canvas = document.createElement('canvas');
    for (let i = 1; i <= doc.numPages; i++) {
      if (popup.closed) throw new Error('Zamknięto okno wydruku.');
      status.textContent = 'Przygotowywanie strony ' + i + ' z ' + doc.numPages;
      const sheet = await doc.getPage(i);
      const viewport = sheet.getViewport({ scale: 2 });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await sheet.render({ canvasContext: canvas.getContext('2d')!, viewport })
        .promise;
      const image = page.createElement('img');
      image.src = canvas.toDataURL('image/png');
      image.alt = 'Strona ' + i;
      page.body.append(image);
      await image.decode();
    }
    const retry = page.createElement('button');
    retry.textContent = 'Drukuj';
    retry.onclick = () => popup.print();
    status.replaceWith(retry);
    popup.focus();
    popup.print();
  } catch (e) {
    popup.close();
    throw e;
  } finally {
    await task?.destroy();
  }
}
function PdfPreview({ pdf, back }: { pdf: PreviewFile; back: () => void }) {
  const [page, setPage] = useState(1);
  const [doc, loaded] = useState<import('pdfjs-dist').PDFDocumentProxy | null>(
    null,
  );
  const [problem, fail] = useState('');
  const [drawing, setDrawing] = useState(true);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let disposed = false;
    let task: import('pdfjs-dist').PDFDocumentLoadingTask | undefined;
    async function load() {
      const engine = await pdfEngine();
      if (disposed) return;
      task = engine.getDocument({
        data: pdf.output('arraybuffer'),
        isEvalSupported: false,
      });
      const result = await task.promise;
      if (!disposed) loaded(result);
    }
    load().catch(() => {
      if (!disposed)
        fail('Nie udało się otworzyć podglądu. Możesz pobrać plik PDF.');
    });
    return () => {
      disposed = true;
      void task?.destroy();
    };
  }, [pdf]);
  useEffect(() => {
    if (!doc) return;
    let disposed = false;
    let task: import('pdfjs-dist').RenderTask | undefined;
    async function draw(file: import('pdfjs-dist').PDFDocumentProxy) {
      setDrawing(true);
      const sheet = await file.getPage(page);
      if (disposed) return;
      const viewport = sheet.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.setAttribute('aria-label', 'Strona ' + page);
      task = sheet.render({
        canvasContext: canvas.getContext('2d')!,
        viewport,
      });
      await task.promise;
      if (disposed || !container.current) return;
      container.current.replaceChildren(canvas);
      container.current.scrollTop = 0;
      setDrawing(false);
    }
    draw(doc).catch(() => {
      if (!disposed) fail('Błąd wyświetlania strony PDF.');
    });
    return () => {
      disposed = true;
      task?.cancel();
    };
  }, [doc, page]);
  return (
    <section className="stock-pdf">
      <div className="stock-pages">
        <button
          className="btn btn-secondary"
          type="button"
          autoFocus
          onClick={back}
        >
          Wróć do ustawień
        </button>
        <button
          className="btn btn-secondary"
          type="button"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          Poprzednia
        </button>
        <span aria-live="polite">
          Strona {page} z {pdf.getNumberOfPages()}
        </span>
        <button
          className="btn btn-secondary"
          type="button"
          disabled={page >= pdf.getNumberOfPages()}
          onClick={() => setPage(page + 1)}
        >
          Następna
        </button>
      </div>
      {problem ? (
        <p role="alert">{problem}</p>
      ) : (
        drawing && <span role="status">Przygotowywanie strony…</span>
      )}
      <div className="stock-pdf-paper" ref={container} />
    </section>
  );
}
interface Props {
  items: EquipmentStockItem[];
  query: string;
  close: () => void;
}

export default function WarehouseExport({ items, query, close }: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  const [format, setFormat] = useState<EquipmentExportFormat>('pdf');
  const [title, setTitle] = useState('Stan magazynowy wyposażenia');
  const [scope, setScope] = useState<StockScope>(
    query.trim() ? 'visible' : 'all',
  );
  const [fields, setFields] = useState(initialFields);
  const [selected, setSelected] = useState(new Set<string>());
  const [search, filter] = useState('');
  const [file, setFile] = useState<PreviewFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const names = useMemo(() => stockNames(items), [items]);
  const filtered = names.filter(([, name]) =>
    normalizeEquipmentSearch(name).includes(normalizeEquipmentSearch(search)),
  );
  const report = useMemo(
    () => buildWarehouseReport(items, title, fields, scope, query, selected),
    [items, title, fields, scope, query, selected],
  );
  const invalid = !title.trim()
    ? 'Wpisz tytuł dokumentu.'
    : !fields.available && !fields.issued && !fields.total
      ? 'Zaznacz co najmniej jedną kolumnę z ilością.'
      : !report.rows.length
        ? 'Brak pozycji do eksportu. Zmień zakres lub zaznacz wyposażenie.'
        : '';
  const paper = format === 'pdf' || format === 'print';
  useEffect(() => {
    const el = modal.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    setError('');
    setSuccess('');
    setFile(null);
  }, [report, format]);
  function mark(keys: string[], add: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const key of keys) {
        if (add) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  }
  async function run(preview = false) {
    if (invalid || busy) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      if (preview) {
        setFile(await createPdf(report, fields));
        return;
      } else if (format === 'print')
        await printWarehouse(async () => file ?? createPdf(report, fields));
      else if (format === 'xlsx') await exportExcel(report, fields);
      else if (format === 'csv') exportCsv(report);
      else
        (file ?? (await createPdf(report, fields))).save(
          createFileName(report.fileTitle, 'pdf'),
        );
      setSuccess(
        format === 'print'
          ? 'Otwarto wydruk.'
          : 'Przygotowano plik ' + format.toUpperCase() + '.',
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Nie udało się przygotować eksportu.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={modal}
      className="equipment-export-dialog stock-export"
      aria-labelledby="stock-heading"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) file ? setFile(null) : close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) {
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            close();
        }
      }}
    >
      <header className="equipment-export-header">
        <div className="equipment-export-header-icon">
          <Download size={23} />
        </div>
        <div className="equipment-export-heading">
          <h2 id="stock-heading">Eksport magazynu</h2>
          <p>Wybierz wyposażenie, układ tabeli i format pliku.</p>
        </div>
        <button
          type="button"
          className="equipment-export-close"
          disabled={busy}
          onClick={close}
          aria-label="Zamknij eksport"
        >
          <X size={21} />
        </button>
      </header>
      {file ? (
        <PdfPreview pdf={file} back={() => setFile(null)} />
      ) : (
        <div className="stock-export-body">
          <fieldset className="equipment-export-fieldset" disabled={busy}>
            <section className="equipment-export-section">
              <h3>
                <FileText size={17} />
                Format dokumentu
              </h3>
              <ExportFormats value={format} onChange={setFormat} />
            </section>
            <section className="equipment-export-section">
              <h3>
                <ListChecks size={17} />
                Zakres danych
              </h3>
              <label className="equipment-export-field">
                <span>Tytuł dokumentu</span>
                <input
                  value={title}
                  maxLength={54}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label className="equipment-export-field">
                <span>Wyposażenie</span>
                <select
                  className="equipment-select"
                  value={scope}
                  onChange={(e) => setScope(e.target.value as StockScope)}
                >
                  <option value="all">Cały magazyn</option>
                  {query.trim() && (
                    <option value="visible">
                      Wyniki wyszukiwania „{query}”
                    </option>
                  )}
                  <option value="selected">Wybrane pozycje</option>
                </select>
              </label>
              {scope === 'selected' && (
                <>
                  <label className="equipment-export-field">
                    <span>Szukaj na liście</span>
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => filter(e.target.value)}
                    />
                  </label>
                  <div className="stock-pick">
                    <button
                      type="button"
                      onClick={() =>
                        mark(
                          filtered.map(([k]) => k),
                          true,
                        )
                      }
                    >
                      {search ? 'Zaznacz widoczne' : 'Zaznacz wszystkie'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelected(new Set())}
                    >
                      Odznacz wszystkie
                    </button>
                  </div>
                  <div className="stock-names">
                    {filtered.map(([key, name]) => (
                      <label key={key} className="equipment-export-option">
                        <input
                          type="checkbox"
                          checked={selected.has(key)}
                          onChange={(e) => mark([key], e.target.checked)}
                        />
                        <span>{name}</span>
                      </label>
                    ))}
                    {!filtered.length && 'Brak wyników.'}
                  </div>
                </>
              )}
            </section>
            <section className="equipment-export-section">
              <h3>
                <Settings2 size={17} />
                Zawartość dokumentu
              </h3>
              <div className="equipment-export-options">
                {stockFields
                  .filter(
                    ([key]) =>
                      format !== 'csv' ||
                      (key !== 'includeSignature' && key !== 'summary'),
                  )
                  .map(([key, label]) => (
                    <label key={key} className="equipment-export-option">
                      <input
                        type="checkbox"
                        checked={fields[key]}
                        onChange={(e) =>
                          setFields({ ...fields, [key]: e.target.checked })
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
              </div>
            </section>
          </fieldset>
          <section className="stock-preview">
            <div className="stock-preview-bar">
              <strong>Podgląd danych</strong>
              <span>
                Wiersze: {report.rows.length} · Kolumny: {report.headers.length}
              </span>
            </div>
            {invalid ? (
              <p role="status">{invalid}</p>
            ) : (
              <div className="stock-sheet">
                {format !== 'csv' && (
                  <>
                    <div className="stock-letterhead">
                      <img src={LOGO_PATH} alt="Logo MDP Karlikowo" />
                      <strong>{report.title}</strong>
                      <small>{formatEquipmentDate(getEquipmentDate())}</small>
                    </div>
                    <p>{report.subtitle}</p>
                  </>
                )}
                <div className="stock-scroll">
                  <table>
                    <thead>
                      <tr>
                        {report.headers.map((label) => (
                          <th key={label}>{label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.rows.map((row, i) => (
                        <tr key={i}>
                          {row.map((v, j) => (
                            <td key={j}>{v}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {format !== 'csv' && fields.includeSignature && (
                  <div className="stock-sign">
                    <span>Sporządził</span>
                    <span>Podpis</span>
                  </div>
                )}
              </div>
            )}
            <small>
              {format === 'csv'
                ? 'CSV zawiera samą tabelę. Tytuł określa nazwę pliku.'
                : 'Dane obejmują aktywne pozycje. Sztuki, pary i komplety są liczone osobno.'}
            </small>
            {paper && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!!invalid || busy}
                onClick={() => run(true)}
              >
                <Eye size={16} />
                Podgląd PDF
              </button>
            )}
          </section>
        </div>
      )}
      {(error || success) && (
        <div
          className={
            'equipment-export-message ' + (error ? 'is-danger' : 'is-success')
          }
          role="status"
        >
          {error || success}
        </div>
      )}
      <footer className="equipment-export-footer">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy}
          onClick={close}
        >
          Zamknij
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || !!invalid}
          onClick={() => run()}
        >
          {busy ? (
            <Loader2 size={18} className="equipment-export-spin" />
          ) : format === 'print' ? (
            <Printer size={18} />
          ) : (
            <Download size={18} />
          )}
          {busy
            ? 'Przygotowywanie…'
            : format === 'print'
              ? 'Drukuj dokument'
              : 'Pobierz ' + format.toUpperCase()}
        </button>
      </footer>
    </dialog>
  );
}
