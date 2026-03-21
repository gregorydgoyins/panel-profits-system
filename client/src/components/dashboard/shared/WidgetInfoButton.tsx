import { Link } from 'wouter';
import { HelpCircle } from 'lucide-react';

interface WidgetInfoButtonProps {
  widgetId: string;
  categoryColor: string;
}

export function WidgetInfoButton({ widgetId, categoryColor }: WidgetInfoButtonProps) {
  return (
    <Link href={`/widget-info/${widgetId}`}>
      <button
        className="flex items-center justify-center w-5 h-5 rounded-full transition-all duration-200 hover:scale-110"
        style={{
          backgroundColor: `${categoryColor}20`,
          border: `1px solid ${categoryColor}60`,
          color: categoryColor,
        }}
        title="Learn more about this widget"
      >
        <HelpCircle className="w-3 h-3" />
      </button>
    </Link>
  );
}
