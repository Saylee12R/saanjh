import React from "react";

const baseInputClasses =
  "w-full rounded-xl border border-brand-border bg-white px-4 py-2.5 text-sm text-brand-text placeholder:text-brand-secondary/60 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15 transition-colors disabled:opacity-60 disabled:bg-brand-bg";

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className = "",
  ...props
}) => <input className={`${baseInputClasses} ${className}`} {...props} />;

export const Textarea: React.FC<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
> = ({ className = "", ...props }) => (
  <textarea className={`${baseInputClasses} ${className}`} {...props} />
);

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = "",
  children,
  ...props
}) => (
  <select className={`${baseInputClasses} ${className}`} {...props}>
    {children}
  </select>
);

export const FieldLabel: React.FC<
  React.LabelHTMLAttributes<HTMLLabelElement>
> = ({ className = "", children, ...props }) => (
  <label
    className={`block text-xs font-semibold uppercase tracking-wider text-brand-secondary mb-1.5 ${className}`}
    {...props}
  >
    {children}
  </label>
);
