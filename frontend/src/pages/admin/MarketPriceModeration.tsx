import React, { useState, useEffect } from 'react';
import { TrendingUp, Plus, Check, RefreshCw } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable } from '../../components/ui/DataTable';
import { marketApi } from '../../services/marketApi';
import { MarketPrice } from '../../types';

export const MarketPriceModeration: React.FC = () => {
  const [prices, setPrices] = useState<MarketPrice[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadPrices = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await marketApi.getPrices();
      setPrices(data);
    } catch (err) {
      console.error('Failed to load mandi prices:', err);
      setError('Unable to load APMC mandi price feeds right now. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPrices();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        variant="admin"
        badge="MARKET MODERATION"
        badgeIcon={TrendingUp}
        title="Mandi Price Feeds & Agmarknet Sync"
        subtitle="Audit live market feeds and verify wholesale data integrity."
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={loadPrices}
            isLoading={isLoading}
            className="bg-white/10 text-white border-white/20 hover:bg-white/20"
          >
            Refresh Feeds
          </Button>
        }
      />

      <Card className="p-6">
        {isLoading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : error ? (
          <ErrorAlert
            variant="card"
            title="Could Not Load Market Feeds"
            message={error}
            onRetry={loadPrices}
          />
        ) : prices.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title="No Mandi Price Feeds Available"
            description="No verified wholesale mandi feeds were returned from the server."
            actionLabel="Refresh Feeds"
            onAction={loadPrices}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <DataTable
            data={prices}
            keyExtractor={(p) => p.id}
            columns={[
              {
                key: 'commodity',
                header: 'Commodity',
                render: (p) => <span className="font-bold text-slate-900">{p.commodity}</span>,
              },
              { key: 'market', header: 'Mandi Market', render: (p) => p.market_name },
              { key: 'state', header: 'State', render: (p) => p.state },
              {
                key: 'modal',
                header: 'Modal Price (₹/Qtl)',
                render: (p) => <span className="font-mono font-bold text-slate-900">₹{p.modal_price_per_quintal}</span>,
              },
              {
                key: 'kg',
                header: 'Per kg',
                render: (p) => <span className="font-mono font-extrabold text-emerald-700">₹{p.price_per_kg}/kg</span>,
              },
              {
                key: 'source',
                header: 'Data Source Tag',
                render: (p) => (
                  <Badge variant={p.data_type === 'LIVE' ? 'green' : 'amber'} size="sm">
                    {p.data_type} DATA
                  </Badge>
                ),
              },
              {
                key: 'verified',
                header: 'Last Verified',
                render: (p) => <span className="text-slate-400">{p.date}</span>,
              },
            ]}
            renderMobileCard={(p) => (
              <div className="space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{p.commodity}</div>
                    <div className="text-slate-500">{p.market_name}, {p.state}</div>
                  </div>
                  <Badge variant={p.data_type === 'LIVE' ? 'green' : 'amber'} size="sm">
                    {p.data_type}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Modal/Qtl</span>
                    <span className="font-mono font-bold text-slate-900">₹{p.modal_price_per_quintal}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Per kg</span>
                    <span className="font-mono font-bold text-emerald-700">₹{p.price_per_kg}/kg</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Verified</span>
                    <span className="text-slate-600">{p.date}</span>
                  </div>
                </div>
              </div>
            )}
          />
        )}
      </Card>
    </div>
  );
};
