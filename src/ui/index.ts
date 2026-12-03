/*
 * Cloud Nine UI kit: every shared primitive. Import from '@/ui' only (never from the files behind it).
 * The living reference is the gallery at #/kit; the written one is docs/handoff/ui-kit.md.
 */
export { cx } from '@/lib/cx';

export { SKILL_META, SKILLS, SkillScope, skillScopeClass, useSkillScope } from './skills';
export type { SkillKey, SkillMeta, SkillScopeKey, SkillScopeProps } from './skills';

export { APP_NAME, useDocumentTitle, useIsMobile, useMediaQuery, useReducedMotion } from './hooks';

export { Button, IconButton, buttonClass } from './Button';
export type { ButtonProps, ButtonSize, ButtonVariant, IconButtonProps } from './Button';

export { Card } from './Card';
export type { CardPadding, CardProps, CardTone } from './Card';

export { Badge, BandBadge, Chip, FilterChips, bandTone, formatBand } from './Badge';
export type { BadgeProps, BadgeTone, BadgeVariant, BandBadgeProps, BandTone, ChipProps, FilterChipsProps } from './Badge';

export { ProgressBar, ProgressRing } from './Progress';
export type { ProgressBarProps, ProgressRingProps, ProgressTone } from './Progress';

export { Segmented, TabPanel, Tabs } from './Tabs';
export type { SegmentedProps, TabPanelProps, TabsProps } from './Tabs';

export { ConfirmDialog, Modal, Sheet } from './Dialog';
export type { ConfirmDialogProps, ConfirmOptions, ModalProps, SheetProps } from './Dialog';

export { Tooltip } from './Tooltip';
export type { TooltipProps, TooltipSide } from './Tooltip';

export { Toaster, askConfirm, toast, toastStore, useConfirm } from './toast';
export type { ToastApi, ToastKind, ToastOptions, ToastRecord, ToastRenderApi } from './toast';

export { Input, SearchInput, Select, Textarea } from './fields';
export type { InputProps, SearchInputProps, SelectProps, TextareaProps } from './fields';

export { Checkbox, RadioCard, RadioCardGroup, Slider, Switch } from './controls';
export type { CheckboxProps, RadioCardGroupProps, RadioCardProps, SliderProps, SwitchProps } from './controls';

export { Spinner } from './Spinner';
export type { SpinnerProps } from './Spinner';

export { EmptyState, ErrorState, Feedback, Skeleton } from './states';
export type { EmptyStateProps, ErrorStateProps, FeedbackProps, FeedbackState, SkeletonProps } from './states';

export { Divider, Kbd, Page, PageHeader, SectionTitle, Stat } from './layout';
export type { DividerProps, PageHeaderProps, PageProps, SectionAction, SectionTitleProps, StatProps, StatTone } from './layout';

export { Dots, Stepper } from './Steps';
export type { DotsProps, StepItem, StepperProps } from './Steps';

export { Accordion } from './Accordion';
export type { AccordionItem, AccordionProps } from './Accordion';

export { Prose } from './Prose';
export type { ProseProps } from './Prose';

export { TimerPill, formatClock, timerLevel, useCountdown, useStopwatch } from './timers';
export type { Countdown, CountdownOptions, Stopwatch, StopwatchOptions, TimerLevel, TimerPillProps } from './timers';

export type { IconProp } from './internal';
