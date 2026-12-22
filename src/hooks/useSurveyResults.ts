import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useYouth } from './useYouth';
import { surveysService } from '../services/surveysService';
import { surveyExportService } from '../services/surveyExportService';
import {
  getSurveyChartTypes,
  sortSurveys,
  type SurveyRecord,
  type SurveyResultsData,
  type SurveyResponse,
  type SurveyRespondentSummary,
  type SurveyChartType,
  type SurveyExportOptions,
} from '../types/survey';

export type SurveyResultsTab =
  | 'statistics'
  | 'questions'
  | 'respondents'
  | 'export';

interface ResultsState {
  key: string;
  survey: SurveyRecord | null;
  results: SurveyResultsData | null;
  responses: SurveyResponse[];
  respondents: SurveyRespondentSummary[];
  loading: boolean;
  error: string | null;
}

const EMPTY_RESULTS: ResultsState = {
  key: '',
  survey: null,
  results: null,
  responses: [],
  respondents: [],
  loading: false,
  error: null,
};

export function useSurveyResults() {
  const youth = useYouth();

  const canView = youth.access.surveyResults;
  const canViewDetails = youth.canViewSurveyDetails;
  const canExportPdf = youth.canExportSurveyPdf;
  const canExportExcel = youth.canExportSurveyExcel;

  const [surveys, setSurveys] = useState<SurveyRecord[]>([]);
  const [listKey, setListKey] = useState('');
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState('');
  const [selectedQuestionId, setSelectedQuestionId] = useState('');
  const [tab, setTab] = useState<SurveyResultsTab>('statistics');
  const [chartType, setChartType] = useState<SurveyChartType>('bar');
  const [search, setSearch] = useState('');
  const [version, setVersion] = useState(0);

  const [data, setData] = useState<ResultsState>(EMPTY_RESULTS);

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const exportLock = useRef(false);
  const mounted = useRef(false);

  const sessionKey = canView
    ? `${youth.userId}:${youth.accountType}:${canViewDetails}:${canExportPdf}:${canExportExcel}`
    : '';

  const resultKey =
    sessionKey && selectedId ? `${sessionKey}:${selectedId}:${version}` : '';

  const sessionRef = useRef(sessionKey);
  const resultRef = useRef(resultKey);

  sessionRef.current = sessionKey;
  resultRef.current = resultKey;

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    setSelectedId('');
    setSelectedQuestionId('');
    setTab('statistics');
    setChartType('bar');
    setSearch('');
    setExportError(null);
    setNotice(null);
    setData(EMPTY_RESULTS);
  }, [sessionKey]);

  useEffect(() => {
    setSurveys([]);
    setListKey('');
    setListError(null);
    setListLoading(Boolean(sessionKey));

    if (!sessionKey) return;

    const controller = new AbortController();

    async function loadSurveys() {
      const unique = new Map<string, SurveyRecord>();
      const cursors = new Set<string>();

      let cursor: string | null = null;

      do {
        const page = await surveysService.listSurveys(
          {
            manage: true,
            filter: 'all',
            cursor,
          },
          controller.signal
        );

        if (controller.signal.aborted) return;

        for (const survey of page.items) {
          if (survey.status !== 'draft') {
            unique.set(survey.id, survey);
          }
        }

        if (!page.hasMore) break;

        if (!page.nextCursor || cursors.has(page.nextCursor)) {
          throw new Error('Nieprawidłowa paginacja ankiet.');
        }

        cursor = page.nextCursor;
        cursors.add(cursor);
      } while (!controller.signal.aborted);

      if (controller.signal.aborted) return;

      const items = sortSurveys(Array.from(unique.values()));

      setSurveys(items);
      setListKey(sessionKey);

      setSelectedId((previous) =>
        items.some((survey) => survey.id === previous)
          ? previous
          : items[0]?.id ?? ''
      );
    }

    loadSurveys()
      .catch((error) => {
        if (!controller.signal.aborted) {
          setListError(surveysService.getSurveysErrorMessage(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setListLoading(false);
        }
      });

    return () => controller.abort();
  }, [sessionKey, version]);

  useEffect(() => {
    if (!resultKey) {
      setData(EMPTY_RESULTS);
      return;
    }

    const controller = new AbortController();

    setData({
      ...EMPTY_RESULTS,
      key: resultKey,
      loading: true,
    });

    setExportError(null);
    setNotice(null);

    async function loadResults() {
      const survey = await surveysService.getSurvey(
        selectedId,
        controller.signal
      );

      const results = await surveysService.getSurveyResults(
        survey,
        controller.signal
      );

      const responses = new Map<string, SurveyResponse>();
      const respondents = new Map<string, SurveyRespondentSummary>();

      if (canViewDetails && survey.settings.privacy === 'named') {
        let cursor: string | null = null;
        const responseCursors = new Set<string>();

        do {
          const page = await surveysService.getSurveyResponses(
            survey,
            cursor,
            controller.signal
          );

          if (controller.signal.aborted) return;

          for (const response of page.items) {
            if (response.privacy !== 'named') {
              throw new Error('Nieprawidłowy tryb odpowiedzi.');
            }

            responses.set(response.id, response);
          }

          if (!page.hasMore) break;

          if (!page.nextCursor || responseCursors.has(page.nextCursor)) {
            throw new Error('Nieprawidłowa paginacja odpowiedzi.');
          }

          cursor = page.nextCursor;
          responseCursors.add(cursor);
        } while (!controller.signal.aborted);

        cursor = null;

        const respondentCursors = new Set<string>();

        do {
          const page = await surveysService.getSurveyRespondents(
            survey,
            cursor,
            controller.signal
          );

          if (controller.signal.aborted) return;

          for (const respondent of page.items) {
            respondents.set(respondent.userId, respondent);
          }

          if (!page.hasMore) break;

          if (!page.nextCursor || respondentCursors.has(page.nextCursor)) {
            throw new Error('Nieprawidłowa paginacja uczestników.');
          }

          cursor = page.nextCursor;
          respondentCursors.add(cursor);
        } while (!controller.signal.aborted);
      }

      if (controller.signal.aborted) return;

      setData({
        key: resultKey,
        survey,
        results,
        responses: Array.from(responses.values()),
        respondents: Array.from(respondents.values()),
        loading: false,
        error: null,
      });
    }

    loadResults().catch((error) => {
      if (!controller.signal.aborted) {
        setData({
          ...EMPTY_RESULTS,
          key: resultKey,
          error: surveysService.getSurveysErrorMessage(error),
        });
      }
    });

    return () => controller.abort();
  }, [resultKey, selectedId, canViewDetails]);

  const dataReady =
    canView &&
    Boolean(resultKey) &&
    data.key === resultKey &&
    !data.loading &&
    !data.error &&
    data.survey !== null &&
    data.results !== null;

  const selectedSurvey = dataReady ? data.survey : null;
  const results = dataReady ? data.results : null;

  const anonymous = selectedSurvey?.settings.privacy === 'anonymous';

  const canViewIndividualResponses = dataReady && canViewDetails && !anonymous;

  const responses = canViewIndividualResponses ? data.responses : [];

  const respondents = canViewIndividualResponses ? data.respondents : [];

  const availableSurveys = canView && listKey === sessionKey ? surveys : [];

  const selectedQuestion = useMemo(
    () =>
      selectedSurvey?.questions.find(
        (question) => question.id === selectedQuestionId
      ) ??
      selectedSurvey?.questions[0] ??
      null,
    [selectedSurvey, selectedQuestionId]
  );

  const questionResult = useMemo(
    () =>
      results?.questions.find(
        (question) => question.questionId === selectedQuestion?.id
      ) ?? null,
    [results, selectedQuestion]
  );

  const availableCharts = useMemo<SurveyChartType[]>(
    () =>
      selectedQuestion ? getSurveyChartTypes(selectedQuestion) : ['table'],
    [selectedQuestion]
  );

  const activeChartType = availableCharts.includes(chartType)
    ? chartType
    : availableCharts[0];

  useEffect(() => {
    if (!canViewIndividualResponses && tab === 'respondents') {
      setTab('statistics');
    }
  }, [canViewIndividualResponses, tab]);

  const visibleRespondents = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pl-PL');

    return [...respondents]
      .filter(
        (respondent) =>
          !term ||
          respondent.displayName.toLocaleLowerCase('pl-PL').includes(term)
      )
      .sort((a, b) =>
        a.displayName.localeCompare(b.displayName, 'pl', {
          sensitivity: 'base',
        })
      );
  }, [respondents, search]);

  const answeredRespondents = visibleRespondents.filter(
    (respondent) => respondent.submissionCount > 0
  );

  const pendingRespondents = visibleRespondents.filter(
    (respondent) => respondent.submissionCount === 0
  );

  function selectSurvey(id: string) {
    if (exporting || !availableSurveys.some((survey) => survey.id === id)) {
      return;
    }

    setSelectedId(id);
    setSelectedQuestionId('');
    setTab('statistics');
    setChartType('bar');
    setSearch('');
    setNotice(null);
    setExportError(null);
  }

  function selectQuestion(id: string) {
    if (selectedSurvey?.questions.some((question) => question.id === id)) {
      setSelectedQuestionId(id);
    }
  }

  function changeChart(value: SurveyChartType) {
    if (availableCharts.includes(value)) {
      setChartType(value);
    }
  }

  function changeTab(value: SurveyResultsTab) {
    if (value === 'respondents' && !canViewIndividualResponses) {
      return;
    }

    if (value === 'export' && !canExportPdf && !canExportExcel) {
      return;
    }

    setTab(value);
  }

  const refresh = useCallback(() => {
    if (!exportLock.current) {
      setVersion((previous) => previous + 1);
    }
  }, []);

  async function exportResults(options: SurveyExportOptions): Promise<boolean> {
    if (!dataReady || !selectedSurvey || !results || exportLock.current) {
      return false;
    }

    if (
      (options.format === 'pdf' && !canExportPdf) ||
      (options.format === 'xlsx' && !canExportExcel)
    ) {
      setExportError('Nie masz uprawnień do tego eksportu.');
      return false;
    }

    const session = sessionKey;
    const key = resultKey;

    exportLock.current = true;
    setExporting(true);
    setExportError(null);
    setNotice(null);

    try {
      await surveyExportService.exportSurvey(
        {
          survey: selectedSurvey,
          results,
          responses: canViewIndividualResponses ? responses : [],
        },
        {
          ...options,
          includeIndividualResponses:
            canViewIndividualResponses && options.includeIndividualResponses,
        }
      );

      if (
        mounted.current &&
        sessionRef.current === session &&
        resultRef.current === key
      ) {
        setNotice('Wygenerowano raport wyników ankiety.');
      }

      return true;
    } catch (error) {
      if (
        mounted.current &&
        sessionRef.current === session &&
        resultRef.current === key
      ) {
        setExportError(surveysService.getSurveysErrorMessage(error));
      }

      return false;
    } finally {
      exportLock.current = false;

      if (mounted.current) {
        setExporting(false);
      }
    }
  }

  return {
    youth,
    ready: youth.ready,
    canView,
    canViewDetails,
    canViewIndividualResponses,
    canExportPdf,
    canExportExcel,
    surveys: availableSurveys,
    listLoading,
    listError: canView ? listError : null,
    selectedId,
    selectSurvey,
    selectedSurvey,
    selectedQuestion,
    selectedQuestionId: selectedQuestion?.id ?? '',
    selectQuestion,
    questionResult,
    results,
    statistics: results?.statistics ?? null,
    anonymous,
    responses,
    respondents,
    visibleRespondents,
    answeredRespondents,
    pendingRespondents,
    search,
    setSearch,
    tab,
    setTab: changeTab,
    chartType: activeChartType,
    setChartType: changeChart,
    availableCharts,
    dataReady,
    loading:
      canView && Boolean(resultKey) && (data.key !== resultKey || data.loading),
    error: canView && data.key === resultKey ? data.error : null,
    refresh,
    exporting,
    exportError,
    exportResults,
    notice,
    clearNotice: () => setNotice(null),
    clearExportError: () => setExportError(null),
  };
}

export type UseSurveyResultsReturn = ReturnType<typeof useSurveyResults>;

export default useSurveyResults;
