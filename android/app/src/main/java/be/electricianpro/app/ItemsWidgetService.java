package be.electricianpro.app;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

public class ItemsWidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Factory(getApplicationContext(), intent.getIntExtra(android.appwidget.AppWidgetManager.EXTRA_APPWIDGET_ID, 0));
    }

    static class Factory implements RemoteViewsFactory {
        private final Context ctx;
        private final int widgetId;
        private String size = "M";
        private boolean light = false;
        private final List<String[]> rows = new ArrayList<>();

        Factory(Context ctx, int widgetId) { this.ctx = ctx; this.widgetId = widgetId; }

        @Override public void onCreate() { }

        @Override
        public void onDataSetChanged() {
            rows.clear();
            try {
                JSONObject o = new JSONObject(ctx.getSharedPreferences(ItemsWidgetProvider.PREFS, Context.MODE_PRIVATE).getString("data", "{}"));
                size = o.optString("size", "M");
                light = o.optBoolean("light", false);
                JSONArray a = o.optJSONArray("items");
                if (a == null) return;
                java.util.Set<String> gone = ItemsWidgetProvider.hidden(ctx);
                for (int i = 0; i < a.length(); i++) {
                    JSONObject it = a.getJSONObject(i);
                    if (gone.contains(it.optString("id"))) continue;
                    rows.add(new String[] { it.optString("n"), it.optString("s"), it.optString("id") });
                }
            } catch (Exception ignored) { }
        }

        @Override public void onDestroy() { rows.clear(); }
        @Override public int getCount() { return rows.size(); }

        @Override
        public RemoteViews getViewAt(int pos) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_item);
            if (pos < 0 || pos >= rows.size()) return v;
            String[] r = rows.get(pos);
            float[] sz = ItemsWidgetProvider.sizes(size);
            // compact when the widget is resized small: names only, no detail line
            boolean compact = false;
            try {
                compact = android.appwidget.AppWidgetManager.getInstance(ctx).getAppWidgetOptions(widgetId)
                        .getInt(android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 200) < 130;
            } catch (Exception ignored) { }
            v.setInt(R.id.widget_item_root, "setBackgroundResource", light ? R.drawable.widget_row_light : R.drawable.widget_row_dark);
            v.setTextViewText(R.id.widget_item_name, r[0]);
            v.setTextColor(R.id.widget_item_name, light ? 0xFF0F172A : 0xFFFFFFFF);
            v.setTextViewTextSize(R.id.widget_item_name, android.util.TypedValue.COMPLEX_UNIT_SP, sz[2]);
            v.setTextViewText(R.id.widget_item_sub, r[1]);
            v.setTextColor(R.id.widget_item_sub, light ? 0xFF64748B : 0xFF94A3B8);
            v.setTextViewTextSize(R.id.widget_item_sub, android.util.TypedValue.COMPLEX_UNIT_SP, sz[3]);
            v.setViewVisibility(R.id.widget_item_sub, (r[1].isEmpty() || compact) ? View.GONE : View.VISIBLE);
            v.setTextColor(R.id.widget_item_check, light ? 0xFFB45309 : 0xFFF5B800);
            v.setOnClickFillInIntent(R.id.widget_item_check, new Intent().putExtra(ItemsWidgetProvider.EXTRA_ITEM, r[2]));
            return v;
        }

        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int pos) { return pos; }
        @Override public boolean hasStableIds() { return false; }
    }
}
