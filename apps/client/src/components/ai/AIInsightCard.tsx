import { AIInsight } from '@budget-planner/shared';
import { AlertTriangle, Info, CheckCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const iconMap = {
  warning: AlertTriangle,
  info: Info,
  success: CheckCircle,
};

const colorMap = {
  warning: 'text-yellow-600 bg-yellow-50 border-yellow-200',
  info: 'text-blue-600 bg-blue-50 border-blue-200',
  success: 'text-green-600 bg-green-50 border-green-200',
};

export function AIInsightCard({ insight }: { insight: AIInsight }) {
  const Icon = iconMap[insight.type];
  return (
    <Card className={cn('border', colorMap[insight.type])}>
      <CardContent className="p-4 flex items-start gap-3">
        <Icon className="h-5 w-5 mt-0.5 flex-shrink-0" />
        <div>
          <p className="font-medium text-sm">{insight.title}</p>
          <p className="text-xs mt-0.5 opacity-80">{insight.description}</p>
        </div>
      </CardContent>
    </Card>
  );
}
