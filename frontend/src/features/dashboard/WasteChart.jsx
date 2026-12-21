import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from 'recharts';

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });

export default function WasteChart({ days }) {
  return (
    <div className="mt-4 h-40 min-w-0" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={days} margin={{ right: 4, top: 18 }}>
          <CartesianGrid vertical={false} stroke="#ffffff18" />
          <XAxis dataKey="date" tickFormatter={date => weekday.format(new Date(date))}
            tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#b8b8c5' }} interval={0} />
          <YAxis allowDecimals={false} width={24} axisLine={false} tickLine={false}
            tick={{ fontSize: 11, fill: '#b8b8c5' }} />
          <Bar dataKey="count" fill="#FFD600" maxBarSize={32} radius={[6, 6, 0, 0]} isAnimationActive={false}
            label={{ position: 'top', fontSize: 12, fill: '#e7e7ef' }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
