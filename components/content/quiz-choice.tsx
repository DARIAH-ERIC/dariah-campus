import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { QuizChoiceForm } from "#/components/content/quiz-choice-form.tsx";

interface QuizChoiceProps {
	answers: Array<{ errorMessage?: ReactNode; kind: "correct" | "incorrect"; label: ReactNode }>;
	buttonLabel?: string;
	errorMessage?: ReactNode;
	question?: ReactNode;
	successMessage?: ReactNode;
	variant: "multiple" | "single";
}

export function QuizChoice(props: Readonly<QuizChoiceProps>): ReactNode {
	const { answers, buttonLabel, errorMessage, question, successMessage, variant } = props;

	const t = useTranslations("content.QuizControls");

	return (
		<QuizChoiceForm
			answers={answers.map((answer) => {
				const { errorMessage, kind, label } = answer;

				return { errorMessage, hasErrorMessage: errorMessage != null, kind, label };
			})}
			errorMessages={errorMessage ?? t("incorrect")}
			nextButtonLabel={t("next-question")}
			previousButtonLabel={t("previous-question")}
			questions={question}
			successMessages={successMessage ?? t("correct")}
			validateButtonLabel={buttonLabel ?? t("validate")}
			variant={variant}
		/>
	);
}
