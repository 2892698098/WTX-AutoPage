using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;

namespace InspectStudio;

public partial class App : Application
{
    private static Mutex? _singleInstance;

    public static string DataDirectory { get; } = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "InspectStudio");

    public static string LogDirectory { get; } = Path.Combine(DataDirectory, "logs");

    protected override void OnStartup(StartupEventArgs e)
    {
        var args = Environment.GetCommandLineArgs();
        bool diagnostic = args.Length >= 2 && args[1].StartsWith("--", StringComparison.Ordinal);
        if (!diagnostic)
        {
            _singleInstance = new Mutex(true, @"Local\InspectStudio.SingleInstance", out bool created);
            if (!created)
            {
                MessageBox.Show("检测对照与交互报告工作台已经在运行。\r\n请切换到已打开的窗口或桌面悬浮窗继续使用。",
                    "检测对照与交互报告", MessageBoxButton.OK, MessageBoxImage.Information);
                Shutdown();
                return;
            }
        }

        DispatcherUnhandledException += (_, exArgs) =>
        {
            Log("DispatcherUnhandledException", exArgs.Exception);
            MessageBox.Show(
                "程序遇到未处理的错误：\r\n\r\n" + exArgs.Exception.Message + "\r\n\r\n日志目录：\r\n" + LogDirectory,
                "检测对照与交互报告", MessageBoxButton.OK, MessageBoxImage.Error);
            exArgs.Handled = true;
            Shutdown(1);
        };
        AppDomain.CurrentDomain.UnhandledException += (_, exArgs) =>
            Log("AppDomain.UnhandledException", exArgs.ExceptionObject as Exception);
        TaskScheduler.UnobservedTaskException += (_, exArgs) =>
        {
            Log("UnobservedTaskException", exArgs.Exception);
            exArgs.SetObserved();
        };

        base.OnStartup(e);
    }

    protected override void OnExit(ExitEventArgs e)
    {
        try { _singleInstance?.ReleaseMutex(); } catch { }
        _singleInstance?.Dispose();
        base.OnExit(e);
    }

    public static void Log(string source, Exception? exception)
    {
        try
        {
            Directory.CreateDirectory(LogDirectory);
            string file = Path.Combine(LogDirectory, "crash-" + DateTime.Now.ToString("yyyyMMdd") + ".log");
            File.AppendAllText(file,
                $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss.fff}] {source}{Environment.NewLine}{exception}{Environment.NewLine}{new string('-', 72)}{Environment.NewLine}");
        }
        catch { }
    }

    public static void Log(string source, string message)
    {
        try
        {
            Directory.CreateDirectory(LogDirectory);
            string file = Path.Combine(LogDirectory, "app-" + DateTime.Now.ToString("yyyyMMdd") + ".log");
            File.AppendAllText(file, $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss.fff}] {source}: {message}{Environment.NewLine}");
        }
        catch { }
    }
}
