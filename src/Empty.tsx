import { CalendarDays, Leaf, Plus } from "lucide-react";

export default function Empty({
  title,
  text,
  action,
  onAction,
  icon = "leaf",
}: {
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
  icon?: "leaf" | "calendar";
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        {icon === "calendar" ? (
          <CalendarDays size={28} strokeWidth={1.2} />
        ) : (
          <Leaf size={30} strokeWidth={1.2} />
        )}
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button className="button secondary" onClick={onAction}>
          <Plus size={16} />
          {action}
        </button>
      )}
    </div>
  );
}
