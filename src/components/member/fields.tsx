// Parts of the member forms
import type { ComponentProps, ReactNode } from "react";

interface FieldProps extends ComponentProps<"input"> {
  id: string;
  label: string;
  help?: string;
}

export function Field({ id, label, help, ...input }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm mb-2">
        {label}
      </label>
      <input
        id={id}
        name={id}
        aria-describedby={help && `${id}-help`}
        className="w-full min-h-11 px-4 rounded-lg border border-[var(--border)] bg-white text-base disabled:opacity-60"
        {...input}
      />
      {help && (
        <p
          id={`${id}-help`}
          className="mt-2 text-sm text-[var(--muted-foreground)]"
        >
          {help}
        </p>
      )}
    </div>
  );
}

export const SubmitButton = (props: ComponentProps<"button">) => (
  <button
    type="submit"
    className="w-full min-h-11 px-5 rounded-lg bg-dark-bg text-dark-text disabled:opacity-60"
    {...props}
  />
);

export const TextButton = (props: ComponentProps<"button">) => (
  <button
    type="button"
    className="min-h-11 underline underline-offset-4 disabled:opacity-60"
    {...props}
  />
);

export const ErrorText = ({ children }: { children: ReactNode }) =>
  children ? (
    <p role="alert" className="text-red-700">
      {children}
    </p>
  ) : null;
