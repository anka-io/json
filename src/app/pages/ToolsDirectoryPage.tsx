import { useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { getToolsByCategory, TOOL_CATEGORIES } from '@/core/registry';
import { useAppStore } from '@/core/store/useAppStore';

export default function ToolsDirectoryPage() {
  const navigate = useNavigate();
  const pushToast = useAppStore((s) => s.pushToast);

  return (
    <div className="h-full w-full overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-[20px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
            应用广场
          </h1>
          <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
            所有工具均基于插件化注册架构构建，纯本地运行、无广告、无数据上传。
          </p>
        </div>

        {TOOL_CATEGORIES.map((category) => {
          const tools = getToolsByCategory(category.id);
          if (tools.length === 0) return null;

          return (
            <section key={category.id} className="flex flex-col gap-3">
              <div className="flex items-baseline gap-2">
                <h2
                  className="text-[15px] font-semibold"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {category.label}
                </h2>
                <span className="text-[12px]" style={{ color: 'var(--color-text-muted)' }}>
                  {category.description}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {tools.map((tool) => {
                  const isReady = tool.status === 'ready';
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        if (isReady) {
                          navigate(tool.path);
                        } else {
                          pushToast('info', `「${tool.name}」正在规划中，欢迎在 GitHub 参与贡献`);
                        }
                      }}
                      className="text-left p-4 rounded-[8px] border transition-colors flex flex-col justify-between gap-3 hover:border-[var(--color-brand)]"
                      style={{
                        backgroundColor: 'var(--color-bg-surface)',
                        borderColor: 'var(--color-border-subtle)',
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className="text-[14px] font-medium"
                            style={{ color: 'var(--color-text-primary)' }}
                          >
                            {tool.name}
                          </span>
                          {isReady ? (
                            tool.badge ? (
                              <span
                                className="text-[11px] px-1.5 py-0.5 rounded-[4px] font-medium shrink-0"
                                style={{
                                  backgroundColor: 'var(--color-brand-subtle)',
                                  color: 'var(--color-brand)',
                                }}
                              >
                                {tool.badge}
                              </span>
                            ) : null
                          ) : (
                            <span
                              className="text-[11px] px-1.5 py-0.5 rounded-[4px] shrink-0"
                              style={{
                                backgroundColor: 'var(--color-bg-subtle)',
                                color: 'var(--color-text-muted)',
                              }}
                            >
                              规划中
                            </span>
                          )}
                        </div>
                        <p
                          className="text-[12px] leading-relaxed m-0"
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          {tool.description}
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-1 text-[12px] font-medium"
                        style={{ color: isReady ? 'var(--color-brand)' : 'var(--color-text-muted)' }}
                      >
                        {isReady ? (
                          <>
                            <span>立即使用</span>
                            <ArrowRight size={13} strokeWidth={1.75} />
                          </>
                        ) : (
                          <>
                            <Sparkles size={13} strokeWidth={1.75} />
                            <span>即将上线</span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
