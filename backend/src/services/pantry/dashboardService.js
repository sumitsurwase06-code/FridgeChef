import mongoose from 'mongoose';
import { PantryItem } from '../../models/PantryItem.js';
import { IngredientScan } from '../../models/IngredientScan.js';
import { emptySummary, expiryWindow, summaryStages } from './pantryService.js';

const dayMs = 86400000;
const istOffset = 330 * 60000;
const distribution = field => [
  { $group: { _id: field, count: { $sum: 1 } } },
  { $sort: { count: -1, _id: 1 } },
  { $project: { _id: 0, value: '$_id', count: 1 } },
];

async function wasteWeek(userId, today) {
  // expiryWindow represents a calendar date as UTC midnight. Waste timestamps are instants.
  const start = today.getTime() - 6 * dayMs;
  const range = { $gte: new Date(start - istOffset), $lt: new Date(start + 7 * dayMs - istOffset) };
  const [report] = await PantryItem.aggregate([
    { $match: { userId, 'waste.recordedAt': range } },
    { $project: { waste: 1 } },
    { $unwind: '$waste' },
    { $match: { 'waste.recordedAt': range } },
    { $facet: {
      days: [{ $group: {
        _id: { $dateToString: { date: '$waste.recordedAt', timezone: 'Asia/Kolkata', format: '%Y-%m-%d' } },
        count: { $sum: 1 },
      } }],
      totals: [
        { $group: { _id: '$waste.unit', quantity: { $sum: '$waste.quantity' } } },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, unit: '$_id', quantity: 1 } },
      ],
    } },
  ]);
  const counts = new Map(report.days.map(day => [day._id, day.count]));
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start + index * dayMs).toISOString().slice(0, 10);
    return { date, count: counts.get(date) ?? 0 };
  });
  return { days, totals: report.totals };
}

export async function getDashboard(id, now = new Date()) {
  const userId = new mongoose.Types.ObjectId(id);
  const window = expiryWindow(now);
  const [inventory, scans, waste] = await Promise.all([
    PantryItem.aggregate([
      { $match: { userId, archivedAt: null } },
      { $project: { name: 1, unit: 1, quantity: 1, storageLocation: 1, category: 1,
        createdAt: 1, expiryDate: 1, lowStockThreshold: 1 } },
      { $facet: {
        summary: summaryStages(window),
        categories: distribution('$category'),
        locations: distribution('$storageLocation'),
        recent: [{ $sort: { createdAt: -1, _id: -1 } }, { $limit: 5 }],
        alerts: [
          { $match: { quantity: { $gt: 0 }, expiryDate: { $ne: null, $lte: window.through } } },
          { $sort: { expiryDate: 1, _id: 1 } }, { $limit: 5 },
        ],
      } },
    ]),
    IngredientScan.aggregate([
      { $match: { userId, source: { $in: ['upload', 'camera'] } } },
      { $sort: { createdAt: -1, _id: -1 } }, { $limit: 4 },
      { $project: { _id: 0, id: '$_id', source: 1, status: 1, createdAt: 1,
        count: { $size: { $cond: [{ $eq: ['$status', 'confirmed'] }, '$confirmedIngredients', '$detectedIngredients'] } },
        imported: { $size: { $ifNull: ['$importedIndexes', []] } },
      } },
    ]),
    wasteWeek(userId, window.today),
  ]);
  const { summary, categories, locations, recent, alerts } = inventory[0];
  const batch = item => ({
    id: item._id, name: item.name, quantity: item.quantity, unit: item.unit,
    storageLocation: item.storageLocation, createdAt: item.createdAt,
    daysToExpiry: item.expiryDate ? Math.round((item.expiryDate - window.today) / dayMs) : null,
  });
  return {
    summary: summary[0] ?? emptySummary, categories, locations,
    recent: recent.map(batch), alerts: alerts.map(batch), scans, waste, updatedAt: now,
  };
}
