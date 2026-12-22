import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useYouth } from './useYouth';
import {
  surveysService,
  isSurveyPreview,
  type SurveyParticipationWithPreview,
  type SurveyFilter,
  type SurveyResponsePage,
} from '../services/surveysService';
import { announcementsService } from '../services/announcementsService';
import type { AnnouncementAudienceOptions } from '../types/announcement';
import {
  SURVEY_PERMISSIONS,
  createSurveyInput,
  createSurveyQuestion,
  createSurveyOption,
  getSurveyStatus,
  normalizeSurveyAnswers,
  sortSurveys,
  type SurveyRecord,
  type SurveyInput,
  type SurveyQuestion,
  type SurveyQuestionType,
  type SurveySettings,
  type SurveyAnswer,
  type SurveyAnswerValue,
  type SurveySubmissionReceipt,
  type SurveyResponse,
} from '../types/survey';

export type SurveyPanelMode =
  | 'none'
  | 'create'
  | 'edit'
  | 'details'
  | 'respond'
  | 'editResponse'
  | 'publish'
  | 'close'
  | 'archive'
  | 'delete'
  | 'success';

const EMPTY_AUDIENCE: AnnouncementAudienceOptions = {
  users: [],
  roles: [],
};

export function useYouthSurveys() {
  const youth = useYouth();

  const canView = youth.access.surveys;

  const canManageAudience =
    youth.canManage && canView && youth.has('youth.surveys.manageAudience');
  const canManage = youth.management.surveys;

  const canRespond = youth.canRespondSurveys;

  const canCreate =
    youth.canManage && canView && youth.has(SURVEY_PERMISSIONS.create);

  const canEdit =
    youth.canManage && canView && youth.has(SURVEY_PERMISSIONS.edit);

  const canPublish =
    youth.canManage && canView && youth.has(SURVEY_PERMISSIONS.publish);

  const canClose =
    youth.canManage && canView && youth.has(SURVEY_PERMISSIONS.close);

  const canArchive =
    youth.canManage && canView && youth.has(SURVEY_PERMISSIONS.archive);

  const canDelete =
    youth.canManage && canView && youth.has(SURVEY_PERMISSIONS.delete);

  const canViewResults = youth.access.surveyResults;

  const [filter, setFilter] = useState<SurveyFilter>('all');

  const [search, setSearch] = useState('');

  const [manage, setManage] = useState(false);

  const [version, setVersion] = useState(0);

  const [now, setNow] = useState(Date.now());

  const [data, setData] = useState<{
    key: string;
    items: SurveyRecord[];
    cursor: string | null;
    hasMore: boolean;
    loading: boolean;
    error: string | null;
  }>({
    key: '',
    items: [],
    cursor: null,
    hasMore: false,
    loading: true,
    error: null,
  });

  const [loadingMore, setLoadingMore] = useState(false);

  const [panelMode, setPanelMode] = useState<SurveyPanelMode>('none');

  const [selectedSurvey, setSelectedSurvey] = useState<SurveyRecord | null>(
    null,
  );

  const [form, setForm] = useState<SurveyInput>(createSurveyInput);

  const [answers, setAnswers] = useState<SurveyAnswer[]>([]);

  const [participation, setParticipation] =
    useState<SurveyParticipationWithPreview | null>(null);

  const [participationLoading, setParticipationLoading] = useState(false);

  const [receipt, setReceipt] = useState<SurveySubmissionReceipt | null>(null);

  const [ownResponses, setOwnResponses] = useState<SurveyResponsePage | null>(
    null,
  );

  const [ownResponsesLoading, setOwnResponsesLoading] = useState(false);

  const [editingResponse, setEditingResponse] = useState<SurveyResponse | null>(
    null,
  );

  const [audienceOptions, setAudienceOptions] =
    useState<AnnouncementAudienceOptions>(EMPTY_AUDIENCE);

  const [audienceLoading, setAudienceLoading] = useState(false);

  const [audienceError, setAudienceError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);

  const busyRef = useRef(false);

  const moreRef = useRef(false);

  const mountedRef = useRef(false);

  const submissionIdRef = useRef<string | null>(null);

  const submissionPayloadRef = useRef<string | null>(null);

  const moreController = useRef<AbortController | null>(null);

  const activeManage = canManage && manage;

  const activeFilter =
    !activeManage && ['draft', 'upcoming', 'archived'].includes(filter)
      ? 'all'
      : filter;

  const sessionKey = canView ? `${youth.userId}:${youth.accountType}` : '';

  const dataKey = sessionKey
    ? `${sessionKey}:${activeManage}:${activeFilter}:${version}`
    : '';

  const sessionRef = useRef(sessionKey);

  const dataKeyRef = useRef(dataKey);

  sessionRef.current = sessionKey;
  dataKeyRef.current = dataKey;

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      moreController.current?.abort();
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setPanelMode('none');
    setSelectedSurvey(null);
    setForm(createSurveyInput());
    setAnswers([]);
    setParticipation(null);
    setReceipt(null);
    setOwnResponses(null);
    setEditingResponse(null);
    setAudienceOptions(EMPTY_AUDIENCE);
    setFormError(null);
    setNotice(null);
    setSearch('');
    setFilter('all');
    setManage(false);

    submissionIdRef.current = null;
    submissionPayloadRef.current = null;
  }, [sessionKey]);

  useEffect(() => {
    if (!canManage) {
      setManage(false);
    }
  }, [canManage]);

  useEffect(() => {
    moreController.current?.abort();
    moreRef.current = false;
    setLoadingMore(false);

    if (!dataKey) {
      setData({
        key: '',
        items: [],
        cursor: null,
        hasMore: false,
        loading: false,
        error: null,
      });

      return;
    }

    const controller = new AbortController();

    setData({
      key: dataKey,
      items: [],
      cursor: null,
      hasMore: false,
      loading: true,
      error: null,
    });

    surveysService
      .listSurveys(
        {
          filter: activeFilter,
          manage: activeManage,
        },
        controller.signal,
      )
      .then((page) => {
        if (controller.signal.aborted) return;

        setData({
          key: dataKey,
          items: page.items,
          cursor: page.nextCursor,
          hasMore: page.hasMore,
          loading: false,
          error: null,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setData({
          key: dataKey,
          items: [],
          cursor: null,
          hasMore: false,
          loading: false,
          error: surveysService.getSurveysErrorMessage(error),
        });
      });

    return () => {
      controller.abort();
      moreController.current?.abort();
    };
  }, [dataKey, activeFilter, activeManage]);

  const dataReady =
    canView && data.key === dataKey && !data.loading && !data.error;

  const entries = useMemo(
    () => (dataReady ? sortSurveys(data.items) : []),
    [dataReady, data.items],
  );

  const visibleEntries = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pl-PL');

    return entries.filter((entry) => {
      const status = getSurveyStatus(entry, now);

      if (!activeManage && status !== 'active' && status !== 'closed') {
        return false;
      }

      if (!term) return true;

      return [entry.title, entry.description, entry.createdByName].some(
        (value) => value.toLocaleLowerCase('pl-PL').includes(term),
      );
    });
  }, [entries, search, activeManage, now]);

  const loading = canView && (data.key !== dataKey || data.loading);

  const error = canView && data.key === dataKey ? data.error : null;

  const hasMore = dataReady && data.hasMore;

  const refresh = useCallback(() => {
    setVersion((previous) => previous + 1);
  }, []);

  async function loadMore() {
    if (
      !dataReady ||
      !data.hasMore ||
      !data.cursor ||
      moreRef.current ||
      busyRef.current
    ) {
      return;
    }

    moreRef.current = true;

    const controller = new AbortController();

    moreController.current = controller;

    const key = dataKey;

    setLoadingMore(true);

    try {
      const page = await surveysService.listSurveys(
        {
          filter: activeFilter,
          manage: activeManage,
          cursor: data.cursor,
        },
        controller.signal,
      );

      if (controller.signal.aborted || dataKeyRef.current !== key) {
        return;
      }

      setData((previous) => {
        if (previous.key !== key) return previous;

        const unique = new Map(
          previous.items.map((entry) => [entry.id, entry]),
        );

        page.items.forEach((entry) => {
          unique.set(entry.id, entry);
        });

        return {
          ...previous,
          items: sortSurveys(Array.from(unique.values())),
          cursor: page.nextCursor,
          hasMore: page.hasMore,
        };
      });
    } catch (error) {
      if (!controller.signal.aborted) {
        setFormError(surveysService.getSurveysErrorMessage(error));
      }
    } finally {
      if (moreController.current === controller) {
        moreRef.current = false;
        moreController.current = null;

        if (mountedRef.current) {
          setLoadingMore(false);
        }
      }
    }
  }

  useEffect(() => {
    if (
      !canManageAudience ||
      !sessionKey ||
      (panelMode !== 'create' && panelMode !== 'edit')
    ) {
      setAudienceLoading(false);
      setAudienceOptions(EMPTY_AUDIENCE);
      setAudienceError(null);
      return;
    }

    const controller = new AbortController();

    setAudienceLoading(true);
    setAudienceError(null);
    setAudienceOptions(EMPTY_AUDIENCE);

    announcementsService
      .getAnnouncementAudienceOptions(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setAudienceOptions(result);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setAudienceError(surveysService.getSurveysErrorMessage(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAudienceLoading(false);
        }
      });

    return () => controller.abort();
  }, [canManageAudience, sessionKey, panelMode]);

  const selectedId = selectedSurvey?.id ?? '';

  const selectedVersion = selectedSurvey?.version ?? 0;

  const needsParticipation =
    canRespond &&
    selectedSurvey !== null &&
    !isSurveyPreview(selectedSurvey) &&
    ['active', 'closed'].includes(getSurveyStatus(selectedSurvey)) &&
    Boolean(selectedId) &&
    (panelMode === 'details' ||
      panelMode === 'respond' ||
      panelMode === 'editResponse');

  useEffect(() => {
    setParticipation(null);
    setParticipationLoading(false);

    if (!sessionKey || !needsParticipation) {
      return;
    }

    const controller = new AbortController();

    setParticipationLoading(true);

    surveysService
      .getSurveyParticipation(selectedId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setParticipation(result);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setFormError(surveysService.getSurveysErrorMessage(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setParticipationLoading(false);
        }
      });

    return () => controller.abort();
  }, [sessionKey, selectedId, selectedVersion, needsParticipation, version]);

  useEffect(() => {
    setOwnResponses(null);
    setOwnResponsesLoading(false);

    if (
      !sessionKey ||
      !canRespond ||
      !selectedSurvey ||
      isSurveyPreview(selectedSurvey) ||
      !['active', 'closed'].includes(getSurveyStatus(selectedSurvey)) ||
      selectedSurvey.settings.privacy !== 'named' ||
      panelMode !== 'details'
    ) {
      return;
    }

    const controller = new AbortController();

    setOwnResponsesLoading(true);

    surveysService
      .getOwnSurveyResponses(selectedSurvey, null, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setOwnResponses(result);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setFormError(surveysService.getSurveysErrorMessage(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setOwnResponsesLoading(false);
        }
      });

    return () => controller.abort();
  }, [sessionKey, canRespond, selectedSurvey, panelMode, version]);

  function closePanel() {
    if (busyRef.current) return;

    setPanelMode('none');
    setSelectedSurvey(null);
    setEditingResponse(null);
    setAnswers([]);
    setReceipt(null);
    setFormError(null);
    setParticipation(null);
    setOwnResponses(null);

    submissionIdRef.current = null;
    submissionPayloadRef.current = null;
  }

  function openCreate() {
    if (!canCreate || busyRef.current) return;

    setSelectedSurvey(null);
    setForm(createSurveyInput());
    setFormError(null);
    setPanelMode('create');
  }

  function openDetails(survey: SurveyRecord) {
    if (!canView || busyRef.current) return;

    if (
      selectedSurvey?.id !== survey.id ||
      selectedSurvey?.version !== survey.version ||
      panelMode !== 'details'
    ) {
      setParticipation(null);
      setOwnResponses(null);
    }
    setSelectedSurvey(survey);
    setFormError(null);
    setReceipt(null);
    setEditingResponse(null);
    setPanelMode('details');
  }

  function openEdit(survey: SurveyRecord) {
    if (!canEdit || busyRef.current || survey.status !== 'draft') {
      return;
    }

    setSelectedSurvey(survey);

    setForm({
      title: survey.title,
      description: survey.description,
      questions: survey.questions.map((question) => ({
        ...question,
        options: question.options.map((option) => ({
          ...option,
        })),
      })),
      settings: { ...survey.settings },
      audience: {
        ...survey.audience,
        accountTypes: [...survey.audience.accountTypes],
        userIds: [...survey.audience.userIds],
        roleIds: [...survey.audience.roleIds],
      },
      startsAt: survey.startsAt.toMillis(),
      endsAt: survey.endsAt?.toMillis() ?? null,
    });

    setFormError(null);
    setPanelMode('edit');
  }

  function openRespond(survey: SurveyRecord) {
    if (isSurveyPreview(survey)) {
      openDetails(survey);
      return;
    }

    if (
      !canRespond ||
      busyRef.current ||
      getSurveyStatus(survey, Date.now()) !== 'active'
    ) {
      return;
    }

    if (
      participation?.surveyId === survey.id &&
      (!participation.canSubmit ||
        participation.applicable === false ||
        participation.previewOnly === true)
    ) {
      return;
    }

    setSelectedSurvey(survey);
    setEditingResponse(null);
    setAnswers(
      survey.questions.map((question) => ({
        questionId: question.id,
        value: null,
      })),
    );

    setReceipt(null);
    setFormError(null);

    submissionIdRef.current = crypto.randomUUID();
    submissionPayloadRef.current = null;

    setPanelMode('respond');
  }

  function openEditResponse(survey: SurveyRecord, response: SurveyResponse) {
    if (
      !canRespond ||
      busyRef.current ||
      isSurveyPreview(survey) ||
      survey.settings.privacy !== 'named' ||
      !survey.settings.allowEditResponse ||
      response.privacy !== 'named' ||
      response.respondentId !== youth.userId ||
      response.surveyId !== survey.id ||
      response.surveyVersion !== survey.version ||
      getSurveyStatus(survey, Date.now()) !== 'active'
    ) {
      return;
    }

    setSelectedSurvey(survey);
    setEditingResponse(response);

    setAnswers(
      response.answers.map((answer) => ({
        questionId: answer.questionId,
        value: Array.isArray(answer.value) ? [...answer.value] : answer.value,
      })),
    );

    setFormError(null);
    setPanelMode('editResponse');
  }

  function openPublish(survey: SurveyRecord) {
    if (!canPublish || busyRef.current || survey.status !== 'draft') {
      return;
    }

    setSelectedSurvey(survey);
    setFormError(null);
    setPanelMode('publish');
  }

  function openClose(survey: SurveyRecord) {
    if (!canClose || busyRef.current || survey.status !== 'published') {
      return;
    }

    setSelectedSurvey(survey);
    setFormError(null);
    setPanelMode('close');
  }

  function openArchive(survey: SurveyRecord) {
    if (!canArchive || busyRef.current || survey.status === 'archived') {
      return;
    }

    setSelectedSurvey(survey);
    setFormError(null);
    setPanelMode('archive');
  }

  function openDelete(survey: SurveyRecord) {
    if (!canDelete || busyRef.current) return;

    setSelectedSurvey(survey);
    setFormError(null);
    setPanelMode('delete');
  }

  function updateForm(values: Partial<SurveyInput>) {
    if ('audience' in values && !canManageAudience) return;
    setForm((previous) => ({
      ...previous,
      ...values,
    }));
  }

  function updateSettings(values: Partial<SurveySettings>) {
    setForm((previous) => {
      const settings = {
        ...previous.settings,
        ...values,
      };

      if (settings.submissionMode === 'single') {
        settings.maxSubmissions = 1;
      } else if (settings.maxSubmissions === 1) {
        settings.maxSubmissions = null;
      }

      if (settings.privacy === 'anonymous') {
        settings.allowEditResponse = false;
      }

      return {
        ...previous,
        settings,
      };
    });
  }

  function addQuestion(type: SurveyQuestionType = 'single') {
    setForm((previous) => {
      if (previous.questions.length >= 50) {
        return previous;
      }

      return {
        ...previous,
        questions: [...previous.questions, createSurveyQuestion(type)],
      };
    });
  }

  function updateQuestion(questionId: string, values: Partial<SurveyQuestion>) {
    setForm((previous) => ({
      ...previous,
      questions: previous.questions.map((question) => {
        if (question.id !== questionId) {
          return question;
        }

        return {
          ...question,
          ...values,
          id: question.id,
        };
      }),
    }));
  }

  function changeQuestionType(questionId: string, type: SurveyQuestionType) {
    setForm((previous) => ({
      ...previous,
      questions: previous.questions.map((question) => {
        if (question.id !== questionId) {
          return question;
        }

        const choice = type === 'single' || type === 'multiple';

        return {
          ...question,
          type,
          options: choice
            ? question.options.length >= 2
              ? question.options
              : [createSurveyOption('Opcja 1'), createSurveyOption('Opcja 2')]
            : [],
        };
      }),
    }));
  }

  function removeQuestion(questionId: string) {
    setForm((previous) => {
      if (previous.questions.length <= 1) {
        return previous;
      }

      return {
        ...previous,
        questions: previous.questions.filter(
          (question) => question.id !== questionId,
        ),
      };
    });
  }

  function duplicateQuestion(questionId: string) {
    setForm((previous) => {
      if (previous.questions.length >= 50) {
        return previous;
      }

      const index = previous.questions.findIndex(
        (question) => question.id === questionId,
      );

      if (index < 0) return previous;

      const source = previous.questions[index];

      const copy: SurveyQuestion = {
        ...source,
        id: crypto.randomUUID(),
        options: source.options.map((option) => ({
          ...option,
          id: crypto.randomUUID(),
        })),
      };

      const questions = [...previous.questions];

      questions.splice(index + 1, 0, copy);

      return {
        ...previous,
        questions,
      };
    });
  }

  function moveQuestion(questionId: string, direction: -1 | 1) {
    setForm((previous) => {
      const questions = [...previous.questions];

      const index = questions.findIndex(
        (question) => question.id === questionId,
      );

      const target = index + direction;

      if (index < 0 || target < 0 || target >= questions.length) {
        return previous;
      }

      [questions[index], questions[target]] = [
        questions[target],
        questions[index],
      ];

      return {
        ...previous,
        questions,
      };
    });
  }

  function addOption(questionId: string) {
    setForm((previous) => ({
      ...previous,
      questions: previous.questions.map((question) => {
        if (
          question.id !== questionId ||
          question.options.length >= 30 ||
          (question.type !== 'single' && question.type !== 'multiple')
        ) {
          return question;
        }

        return {
          ...question,
          options: [
            ...question.options,
            createSurveyOption(`Opcja ${question.options.length + 1}`),
          ],
        };
      }),
    }));
  }

  function updateOption(questionId: string, optionId: string, label: string) {
    setForm((previous) => ({
      ...previous,
      questions: previous.questions.map((question) =>
        question.id === questionId
          ? {
              ...question,
              options: question.options.map((option) =>
                option.id === optionId ? { ...option, label } : option,
              ),
            }
          : question,
      ),
    }));
  }

  function removeOption(questionId: string, optionId: string) {
    setForm((previous) => ({
      ...previous,
      questions: previous.questions.map((question) =>
        question.id === questionId && question.options.length > 2
          ? {
              ...question,
              options: question.options.filter(
                (option) => option.id !== optionId,
              ),
            }
          : question,
      ),
    }));
  }

  function setAnswer(questionId: string, value: SurveyAnswerValue) {
    if (
      busyRef.current ||
      submissionPayloadRef.current !== null ||
      !selectedSurvey?.questions.some((question) => question.id === questionId)
    ) {
      return;
    }

    setAnswers((previous) => {
      const next = previous.filter(
        (answer) => answer.questionId !== questionId,
      );

      return [
        ...next,
        {
          questionId,
          value,
        },
      ];
    });
  }

  function toggleMultipleAnswer(questionId: string, optionId: string) {
    if (busyRef.current || submissionPayloadRef.current !== null) {
      return;
    }

    const question = selectedSurvey?.questions.find(
      (item) => item.id === questionId,
    );

    if (
      !question ||
      question.type !== 'multiple' ||
      !question.options.some((option) => option.id === optionId)
    ) {
      return;
    }

    setAnswers((previous) => {
      const current = previous.find(
        (answer) => answer.questionId === questionId,
      )?.value;

      const values = Array.isArray(current) ? current : [];

      const next = values.includes(optionId)
        ? values.filter((id) => id !== optionId)
        : [...values, optionId];

      return [
        ...previous.filter((answer) => answer.questionId !== questionId),
        {
          questionId,
          value: next,
        },
      ];
    });
  }

  async function runAction<T>(
    action: () => Promise<T>,
    onSuccess: (result: T) => void,
  ): Promise<boolean> {
    if (!sessionKey || !canView || busyRef.current) {
      return false;
    }

    const session = sessionKey;

    busyRef.current = true;
    setBusy(true);
    setFormError(null);
    setNotice(null);

    try {
      const result = await action();

      if (!mountedRef.current || sessionRef.current !== session) {
        return false;
      }

      onSuccess(result);

      return true;
    } catch (error) {
      if (mountedRef.current && sessionRef.current === session) {
        setFormError(surveysService.getSurveysErrorMessage(error));
      }

      return false;
    } finally {
      busyRef.current = false;

      if (mountedRef.current) {
        setBusy(false);
      }
    }
  }

  function finish(message: string, survey?: SurveyRecord) {
    setNotice(message);

    if (survey) {
      setSelectedSurvey(survey);
      setPanelMode('details');
    } else {
      setSelectedSurvey(null);
      setPanelMode('none');
    }

    refresh();
  }

  async function saveSurvey() {
    if (!canManageAudience) {
      const original =
        panelMode === 'edit'
          ? selectedSurvey?.audience
          : createSurveyInput().audience;
      if (JSON.stringify(form.audience) !== JSON.stringify(original)) {
        setFormError(
          'Uprawnienia do odbiorców zmieniły się. Otwórz formularz ponownie.',
        );
        return false;
      }
    }
    if (panelMode === 'create' && canCreate) {
      return runAction(
        () => surveysService.createSurvey(form),
        (survey) => {
          finish('Utworzono ankietę.', survey);
        },
      );
    }

    if (panelMode === 'edit' && canEdit && selectedSurvey?.status === 'draft') {
      const survey = selectedSurvey;

      return runAction(
        () => surveysService.updateSurvey(survey.id, form, survey.version),
        (updated) => {
          finish('Zapisano zmiany ankiety.', updated);
        },
      );
    }

    return false;
  }

  async function publishSelected() {
    if (!canPublish || selectedSurvey?.status !== 'draft') {
      return false;
    }

    const id = selectedSurvey.id;

    return runAction(
      () => surveysService.publishSurvey(id),
      (survey) => {
        finish('Opublikowano ankietę.', survey);
      },
    );
  }

  async function closeSelected() {
    if (!canClose || selectedSurvey?.status !== 'published') {
      return false;
    }

    const id = selectedSurvey.id;

    return runAction(
      () => surveysService.closeSurvey(id),
      (survey) => {
        finish('Zamknięto ankietę.', survey);
      },
    );
  }

  async function archiveSelected() {
    if (!canArchive || !selectedSurvey) {
      return false;
    }

    const id = selectedSurvey.id;

    return runAction(
      () => surveysService.archiveSurvey(id),
      () => {
        finish('Zarchiwizowano ankietę.');
      },
    );
  }

  async function deleteSelected() {
    if (!canDelete || !selectedSurvey) {
      return false;
    }

    const id = selectedSurvey.id;

    return runAction(
      () => surveysService.deleteSurvey(id),
      () => {
        finish('Usunięto ankietę.');
      },
    );
  }

  async function togglePinned(survey: SurveyRecord) {
    if (!canEdit) return false;

    return runAction(
      () => surveysService.setSurveyPinned(survey.id, !survey.settings.pinned),
      (updated) => {
        finish(
          updated.settings.pinned ? 'Przypięto ankietę.' : 'Odpięto ankietę.',
          updated,
        );
      },
    );
  }

  async function submitResponse() {
    if (
      !canRespond ||
      !selectedSurvey ||
      isSurveyPreview(selectedSurvey) ||
      panelMode !== 'respond' ||
      busyRef.current ||
      participationLoading ||
      participation?.surveyId !== selectedSurvey.id ||
      !participation.canSubmit ||
      participation.applicable === false ||
      participation.previewOnly === true ||
      getSurveyStatus(selectedSurvey, Date.now()) !== 'active'
    ) {
      return false;
    }

    const survey = selectedSurvey;

    let normalized: SurveyAnswer[];

    try {
      normalized = normalizeSurveyAnswers(survey.questions, answers);
    } catch (error) {
      setFormError(surveysService.getSurveysErrorMessage(error));

      return false;
    }

    const payload = JSON.stringify(normalized);

    if (
      submissionPayloadRef.current !== null &&
      submissionPayloadRef.current !== payload
    ) {
      setFormError('Ponów przesłanie tego samego formularza.');

      return false;
    }

    const submissionId = submissionIdRef.current ?? crypto.randomUUID();

    submissionIdRef.current = submissionId;
    submissionPayloadRef.current = payload;

    return runAction(
      () => surveysService.submitSurvey(survey, normalized, submissionId),
      (result) => {
        setReceipt(result);

        setParticipation({
          surveyId: survey.id,
          submissionCount: result.submissionCount,
          remainingSubmissions: result.remainingSubmissions,
          canSubmit:
            result.remainingSubmissions === null ||
            result.remainingSubmissions > 0,
        });

        submissionIdRef.current = null;
        submissionPayloadRef.current = null;

        setAnswers([]);
        setEditingResponse(null);
        setPanelMode('success');
        setNotice('Przesłano odpowiedzi.');
        refresh();
      },
    );
  }

  async function saveEditedResponse() {
    if (
      !canRespond ||
      !selectedSurvey ||
      isSurveyPreview(selectedSurvey) ||
      !editingResponse ||
      panelMode !== 'editResponse' ||
      editingResponse.privacy !== 'named' ||
      editingResponse.respondentId !== youth.userId ||
      !selectedSurvey.settings.allowEditResponse ||
      getSurveyStatus(selectedSurvey, Date.now()) !== 'active'
    ) {
      return false;
    }

    const survey = selectedSurvey;
    const responseId = editingResponse.id;

    return runAction(
      () => surveysService.updateSurveyResponse(survey, responseId, answers),
      () => {
        setEditingResponse(null);
        setAnswers([]);
        finish('Zapisano zmiany odpowiedzi.', survey);
      },
    );
  }

  async function loadMoreOwnResponses() {
    if (
      !selectedSurvey ||
      isSurveyPreview(selectedSurvey) ||
      selectedSurvey.settings.privacy !== 'named' ||
      !ownResponses?.hasMore ||
      !ownResponses.nextCursor ||
      ownResponsesLoading
    ) {
      return false;
    }

    const survey = selectedSurvey;
    const cursor = ownResponses.nextCursor;

    return runAction(
      () => surveysService.getOwnSurveyResponses(survey, cursor),
      (page) => {
        setOwnResponses((previous) => {
          const unique = new Map(
            (previous?.items ?? []).map((item) => [item.id, item]),
          );

          page.items.forEach((item) => {
            unique.set(item.id, item);
          });

          return {
            ...page,
            items: Array.from(unique.values()),
          };
        });
      },
    );
  }

  function respondAgain() {
    if (
      !selectedSurvey ||
      !receipt ||
      (receipt.remainingSubmissions !== null &&
        receipt.remainingSubmissions <= 0)
    ) {
      return;
    }

    openRespond(selectedSurvey);
  }

  function changeManage(value: boolean) {
    if (busyRef.current) return;

    setManage(canManage && value);
    setFilter('all');
    setSearch('');
    closePanel();
  }

  const previewOnly =
    selectedSurvey !== null &&
    (isSurveyPreview(selectedSurvey) ||
      (participation?.surveyId === selectedSurvey.id &&
        (participation.previewOnly === true ||
          participation.applicable === false)));

  const canSubmitSelected =
    canRespond &&
    !previewOnly &&
    Boolean(selectedSurvey) &&
    !participationLoading &&
    participation?.surveyId === selectedSurvey?.id &&
    participation?.canSubmit === true &&
    selectedSurvey !== null &&
    getSurveyStatus(selectedSurvey, now) === 'active';

  return {
    youth,
    ready: youth.ready,
    canView,
    canManageAudience,
    canManage,
    canRespond: canRespond && !previewOnly,
    previewOnly,
    canCreate,
    canEdit,
    canPublish,
    canClose,
    canArchive,
    canDelete,
    canViewResults,
    canSubmitSelected,
    manage: activeManage,
    setManage: changeManage,
    filter: activeFilter,
    setFilter,
    search,
    setSearch,
    now,
    entries,
    visibleEntries,
    totalLoaded: entries.length,
    dataReady,
    loading,
    loadingMore,
    hasMore,
    error,
    refresh,
    loadMore,
    panelMode,
    selectedSurvey: canView ? selectedSurvey : null,
    form,
    setForm,
    updateForm,
    updateSettings,
    addQuestion,
    updateQuestion,
    changeQuestionType,
    removeQuestion,
    duplicateQuestion,
    moveQuestion,
    addOption,
    updateOption,
    removeOption,
    answers,
    setAnswer,
    toggleMultipleAnswer,
    submissionLocked: submissionPayloadRef.current !== null,
    participation,
    participationLoading,
    receipt,
    ownResponses,
    ownResponsesLoading,
    loadMoreOwnResponses,
    editingResponse,
    audienceOptions,
    audienceLoading,
    audienceError,
    busy,
    formError,
    notice,
    clearFormError: () => setFormError(null),
    clearNotice: () => setNotice(null),
    openCreate,
    openDetails,
    openEdit,
    openRespond,
    openEditResponse,
    openPublish,
    openClose,
    openArchive,
    openDelete,
    closePanel,
    saveSurvey,
    publishSelected,
    closeSelected,
    archiveSelected,
    deleteSelected,
    togglePinned,
    submitResponse,
    saveEditedResponse,
    respondAgain,
  };
}

export type UseYouthSurveysReturn = ReturnType<typeof useYouthSurveys>;

export default useYouthSurveys;
