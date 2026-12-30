"use client";

import { CalendarIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatDate } from "@/lib/helpers/format-date";
import { parseTypedDate } from "@/lib/helpers/parse-typed-date";

const UNREADABLE = "Can’t read this date. Try 29/12/2026 or 29 Dec 2026.";

type CalendarPopoverProps = {
  value?: Date;
  onChange: (date?: Date) => void;
  label?: string;
  disabled?: boolean;
  placeholder?: string;
  id?: string;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
  "aria-describedby"?: string;
};

const boxText = (date: Date | undefined) => (date ? formatDate(date) : "");

/**
 * True when a date box still holds text that can't be read; it is focused and
 * explained. Call first in save handlers that run from a button click, so the
 * previous date isn't saved instead. (Real <form> submits are blocked by the
 * browser.) Only looks inside the open dialog when there is one.
 */
export function hasUnreadableDate() {
  const dialogs = document.querySelectorAll('[role="dialog"]');
  const root = dialogs[dialogs.length - 1] ?? document;
  const input = root.querySelector<HTMLInputElement>(
    "input[data-date-input]:invalid",
  );
  if (!input) return false;
  input.focus();
  input.reportValidity();
  return true;
}

/**
 * Date box: type a date or pick one. What's typed is left alone until Enter or
 * leaving the box; only then is it read and passed to `onChange`.
 */
export default function CalendarPopover({
  value,
  onChange,
  disabled = false,
  placeholder = "Pick a date",
  id,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: CalendarPopoverProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Date | undefined>(value);
  /** Text being typed; null while the box just shows `value`. */
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();

  // A new value from outside (reset, clear filters, calendar) replaces the draft.
  const time = value?.getTime();
  const [seenTime, setSeenTime] = useState(time);
  if (time !== seenTime) {
    setSeenTime(time);
    setMonth(value);
    setDraft(null);
    setError("");
  }

  useEffect(() => {
    inputRef.current?.setCustomValidity(error);
  }, [error]);

  /** Reads the typed text; false when it isn't a date. */
  function commit() {
    if (draft === null) return true;
    if (draft.trim() === "") {
      // Where a date is required the caller ignores this and `value` comes back.
      setDraft(null);
      setError("");
      if (value) onChange(undefined);
      return true;
    }
    const parsed =
      draft.trim() === boxText(value) ? value : parseTypedDate(draft);
    if (!parsed) {
      setError(UNREADABLE);
      return false;
    }
    setDraft(null);
    setError("");
    setMonth(parsed);
    if (parsed.toDateString() !== value?.toDateString()) onChange(parsed);
    return true;
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative flex gap-2">
        <Input
          ref={inputRef}
          data-date-input
          id={id}
          value={draft ?? boxText(value)}
          placeholder={placeholder}
          className="bg-card pr-10 text-foreground"
          disabled={disabled}
          autoComplete="off"
          aria-invalid={error ? true : invalid}
          aria-describedby={error ? errorId : describedBy}
          onChange={(e) => {
            setDraft(e.target.value);
            setError("");
          }}
          onBlur={() => commit()}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (commit()) setOpen(true);
            }
            // The first Enter only reads the date; it doesn't submit the form.
            if (e.key === "Enter" && draft !== null) {
              e.preventDefault();
              commit();
            }
          }}
        />

        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className="absolute top-1/2 right-2 size-6 -translate-y-1/2"
              disabled={disabled}
            >
              <CalendarIcon className="size-3.5" />
              <span className="sr-only">Select date</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent
            className="w-auto overflow-hidden p-0"
            align="end"
            alignOffset={-8}
            sideOffset={10}
          >
            <Calendar
              mode="single"
              selected={value}
              captionLayout="dropdown"
              month={month}
              onMonthChange={setMonth}
              onSelect={(date) => {
                setDraft(null);
                setError("");
                onChange(date);
                setMonth(date ?? value);
                setOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
