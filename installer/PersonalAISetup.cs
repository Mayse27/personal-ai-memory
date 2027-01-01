using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Windows.Forms;

[assembly: AssemblyTitle("Personal AI 小本本 · 安装程序")]
[assembly: AssemblyProduct("Personal AI 小本本")]
[assembly: AssemblyVersion("1.2.1.0")]
[assembly: AssemblyFileVersion("1.2.1.0")]

namespace PersonalAISetup
{
    internal sealed class Options
    {
        public string AppDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PersonalAI");
        public string HomeDir = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        public string DesktopDir = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        public string StartMenuDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.StartMenu), "Programs", "Personal AI");
        public bool Silent = false;
        public bool NoClients = false;
        public bool NoShortcuts = false;
    }

    internal static class Native
    {
        [System.Runtime.InteropServices.DllImport("user32.dll")]
        public static extern bool SetProcessDPIAware();
        [System.Runtime.InteropServices.DllImport("user32.dll")]
        public static extern bool DestroyIcon(IntPtr hIcon);
    }

    internal sealed class Installer
    {
        public const string ProductVersion = "1.2.1";
        public const string ServerName = "personal-ai-memory";
        private readonly Options o;
        private readonly JavaScriptSerializer ser = new JavaScriptSerializer();
        private readonly Action<string, int> report;
        private readonly Dictionary<string, object> result = new Dictionary<string, object>();
        private readonly List<string> warnings = new List<string>();
        private readonly Dictionary<string, object> clients = new Dictionary<string, object>();
        private string corePath, notebookPath, iconPath, vaultDir, backupRoot, stamp;
        private string vaultState = "existing";

        public Installer(Options options, Action<string, int> onProgress)
        {
            o = options;
            report = onProgress;
        }

        private static void Dbg(string message)
        {
#if DEBUG
            try
            {
                File.AppendAllText(Path.Combine(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location), "pai-setup-debug.log"), message + "\n");
            }
            catch { }
#endif
        }

        private void Say(string text, int percent)
        {
            if (report != null) report(text, percent);
        }

        private static string Sha256(byte[] data)
        {
            using (SHA256 h = SHA256.Create())
            {
                byte[] d = h.ComputeHash(data);
                StringBuilder b = new StringBuilder();
                for (int i = 0; i < d.Length; i++) b.Append(d[i].ToString("x2"));
                return b.ToString();
            }
        }

        private static string Sha256File(string path)
        {
            using (SHA256 h = SHA256.Create())
            using (FileStream f = File.OpenRead(path))
            {
                byte[] d = h.ComputeHash(f);
                StringBuilder b = new StringBuilder();
                for (int i = 0; i < d.Length; i++) b.Append(d[i].ToString("x2"));
                return b.ToString();
            }
        }

        private static byte[] Gunzip(Assembly asm, string resourceName)
        {
            using (Stream raw = asm.GetManifestResourceStream(resourceName))
            {
                if (raw == null) throw new InvalidOperationException("安装包缺少内嵌组件：" + resourceName);
                using (GZipStream gz = new GZipStream(raw, CompressionMode.Decompress))
                using (MemoryStream ms = new MemoryStream())
                {
                    gz.CopyTo(ms);
                    return ms.ToArray();
                }
            }
        }

        private void Backup(string source, string label)
        {
            if (!File.Exists(source)) return;
            string dest = Path.Combine(backupRoot, label);
            Directory.CreateDirectory(Path.GetDirectoryName(dest));
            File.Copy(source, dest, false);
        }

        private string PutBinary(Assembly asm, string resourceName, string target, string label)
        {
            byte[] bytes = Gunzip(asm, resourceName);
            string wanted = Sha256(bytes);
            if (File.Exists(target) && string.Equals(Sha256File(target), wanted, StringComparison.OrdinalIgnoreCase))
                return "unchanged";
            Directory.CreateDirectory(Path.GetDirectoryName(target));
            string temp = target + ".new-" + Guid.NewGuid().ToString("N");
            File.WriteAllBytes(temp, bytes);
            bool existed = File.Exists(target);
            if (existed) Backup(target, label);
            try
            {
                if (existed) File.Replace(temp, target, null);
                else File.Move(temp, target);
                return existed ? "updated" : "installed";
            }
            catch (IOException ex)
            {
                try { File.Delete(temp); } catch { }
                throw new IOException("无法更新 " + Path.GetFileName(target) + "：文件正在被使用。请先关闭正在使用它的 AI 客户端或 DSH，再重新运行安装包。原始错误：" + ex.Message, ex);
            }
            catch (UnauthorizedAccessException ex)
            {
                try { File.Delete(temp); } catch { }
                throw new IOException("无法更新 " + Path.GetFileName(target) + "：当前用户没有写入权限。原始错误：" + ex.Message, ex);
            }
        }

        private void PutIcon(Assembly asm)
        {
            using (Stream s = asm.GetManifestResourceStream("personalai.ico"))
            {
                if (s == null) throw new InvalidOperationException("安装包缺少内嵌图标");
                using (MemoryStream ms = new MemoryStream())
                {
                    s.CopyTo(ms);
                    byte[] bytes = ms.ToArray();
                    string wanted = Sha256(bytes);
                    string[] candidates = new string[] { iconPath, Path.Combine(o.AppDir, "personalai-installer.ico") };
                    Exception last = null;
                    for (int i = 0; i < candidates.Length; i++)
                    {
                        string candidate = candidates[i];
                        try
                        {
                            if (File.Exists(candidate) && string.Equals(Sha256File(candidate), wanted, StringComparison.OrdinalIgnoreCase))
                            {
                                iconPath = candidate;
                                return;
                            }
                            if (File.Exists(candidate)) Backup(candidate, "binaries/" + Path.GetFileName(candidate));
                            string temp = candidate + ".new-" + Guid.NewGuid().ToString("N");
                            File.WriteAllBytes(temp, bytes);
                            try
                            {
                                if (File.Exists(candidate)) File.Replace(temp, candidate, null);
                                else File.Move(temp, candidate);
                                iconPath = candidate;
                                return;
                            }
                            catch
                            {
                                try { File.Delete(temp); } catch { }
                                throw;
                            }
                        }
                        catch (Exception ex)
                        {
                            last = ex;
                            Dbg("icon candidate failed " + candidate + " :: " + ex.Message);
                        }
                    }
                    // 图标只用于快捷方式外观，不应当挡住安装本身。
                    warnings.Add("快捷方式图标没有放好，入口仍可使用：" + last.Message);
                }
            }
        }

        private string Run(ProcessStartInfo ps, string what)
        {
            using (Process p = new Process())
            {
                p.StartInfo = ps;
                try
                {
                    if (!p.Start()) throw new InvalidOperationException(what + " 无法启动");
                }
                catch (Exception ex)
                {
                    throw new InvalidOperationException(what + " 无法启动：" + ex.Message, ex);
                }
                string stdout = p.StandardOutput.ReadToEnd();
                string stderr = p.StandardError.ReadToEnd();
                p.WaitForExit();
                if (p.ExitCode != 0)
                    throw new InvalidOperationException(what + " 失败（退出码 " + p.ExitCode + "）：" + (stderr + stdout).Trim());
                return stdout;
            }
        }

        private ProcessStartInfo Cli(string args)
        {
            ProcessStartInfo ps = new ProcessStartInfo(corePath, args);
            ps.UseShellExecute = false;
            ps.CreateNoWindow = true;
            ps.RedirectStandardOutput = true;
            ps.RedirectStandardError = true;
            ps.WorkingDirectory = o.AppDir;
            ps.StandardOutputEncoding = Encoding.UTF8;
            ps.StandardErrorEncoding = Encoding.UTF8;
            return ps;
        }

        public static string Q(string value)
        {
            return "\"" + value.Replace("\"", "\\\"") + "\"";
        }

        private string AddAgent(string id)
        {
            string first = id;
            string candidate = first;
            for (int attempt = 0; attempt < 2; attempt++)
            {
                try
                {
                    string stdout = Run(Cli("add-agent " + Q(vaultDir) + " " + candidate + " work,personal"), "创建 " + id + " 的专用访问凭据");
                    string[] lines = stdout.Replace("\r", "").Split('\n');
                    bool next = false;
                    foreach (string line in lines)
                    {
                        if (next && line.Trim().Length > 0) return line.Trim();
                        if (line.IndexOf("AGENT TOKEN", StringComparison.OrdinalIgnoreCase) >= 0) next = true;
                    }
                    throw new InvalidOperationException("没有从 add-agent 输出里读到新 token");
                }
                catch (InvalidOperationException ex)
                {
                    // A vault should be new here. If it is an older vault where this
                    // agent id already exists but its config was lost, use a fresh
                    // id instead of rotating or guessing an existing credential.
                    if (attempt == 0 && ex.Message.IndexOf("already exist", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        candidate = id + "-" + DateTime.UtcNow.ToString("yyyyMMddHHmmss");
                        continue;
                    }
                    throw;
                }
            }
            throw new InvalidOperationException("无法创建代理：" + id);
        }

        private static string PrettyPath(string path)
        {
            return path.Replace('\\', '/');
        }

        private void ConfigureCodex()
        {
            string dir = Path.Combine(o.HomeDir, ".codex");
            string path = Path.Combine(dir, "config.toml");
            if (!File.Exists(path) && !Directory.Exists(dir)) { clients["codex"] = "not-detected"; return; }
            Directory.CreateDirectory(dir);
            string text = File.Exists(path) ? File.ReadAllText(path, Encoding.UTF8) : "";
            string header = @"\[mcp_servers\.personal-ai-memory\]";
            if (Regex.IsMatch(text, header)) { clients["codex"] = "already-configured"; return; }
            string token = AddAgent("codex");
            string block = "\n[mcp_servers.personal-ai-memory]\n"
                + "command = \"" + PrettyPath(corePath) + "\"\n"
                + "args = [\"serve\", \"" + PrettyPath(vaultDir) + "\"]\n\n"
                + "[mcp_servers.personal-ai-memory.env]\n"
                + "PAI_AGENT_TOKEN = \"" + token + "\"\n";
            if (File.Exists(path)) Backup(path, "clients/codex/config.toml");
            if (text.Length > 0 && !text.EndsWith("\n")) text += "\n";
            File.WriteAllText(path, text + block, new UTF8Encoding(false));
            clients["codex"] = "configured";
        }

        private static string ReadServerToken(Dictionary<string, object> servers)
        {
            object rawEntry;
            if (!servers.TryGetValue(ServerName, out rawEntry)) return null;
            Dictionary<string, object> entry = rawEntry as Dictionary<string, object>;
            if (entry == null) return null;
            object rawEnv;
            if (!entry.TryGetValue("env", out rawEnv)) return null;
            Dictionary<string, object> env = rawEnv as Dictionary<string, object>;
            if (env == null) return null;
            object rawToken;
            if (!env.TryGetValue("PAI_AGENT_TOKEN", out rawToken)) return null;
            string token = rawToken as string;
            return string.IsNullOrEmpty(token) ? null : token;
        }

        private static string ReadServerCommand(Dictionary<string, object> servers)
        {
            object rawEntry;
            if (!servers.TryGetValue(ServerName, out rawEntry)) return null;
            Dictionary<string, object> entry = rawEntry as Dictionary<string, object>;
            if (entry == null) return null;
            object rawCmd;
            if (!entry.TryGetValue("command", out rawCmd)) return null;
            return rawCmd as string;
        }

        private string ReadConfiguredToken(string path)
        {
            if (!File.Exists(path)) return null;
            string old = File.ReadAllText(path, Encoding.UTF8);
            if (old.Trim().Length == 0) return null;
            Dictionary<string, object> root = ser.Deserialize<Dictionary<string, object>>(old);
            if (root == null) return null;
            object rawServers;
            if (!root.TryGetValue("mcpServers", out rawServers)) return null;
            Dictionary<string, object> servers = rawServers as Dictionary<string, object>;
            return servers == null ? null : ReadServerToken(servers);
        }

        private static void MergeClientStatus(Dictionary<string, object> clients, string key, string status)
        {
            string cur = clients.ContainsKey(key) ? Convert.ToString(clients[key]) : null;
            if (cur == null || cur == "not-detected") { clients[key] = status; return; }
            if (cur == "already-configured" && status != "already-configured") clients[key] = status;
        }

        private string ConfigureJsonClient(string id, string path, bool detected, string label, string sharedToken = null, string backupTag = null)
        {
            if (!detected) return "not-detected";
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            Dictionary<string, object> root;
            if (File.Exists(path))
            {
                string old = File.ReadAllText(path, Encoding.UTF8);
                if (old.Trim().Length == 0) root = new Dictionary<string, object>(StringComparer.Ordinal);
                else root = ser.Deserialize<Dictionary<string, object>>(old);
                if (root == null) throw new InvalidOperationException(label + " 的配置不是 JSON 对象，没有改动它：" + path);
            }
            else root = new Dictionary<string, object>(StringComparer.Ordinal);
            object rawServers;
            Dictionary<string, object> servers;
            if (root.TryGetValue("mcpServers", out rawServers) && rawServers is Dictionary<string, object>)
                servers = (Dictionary<string, object>)rawServers;
            else
            {
                servers = new Dictionary<string, object>(StringComparer.Ordinal);
                root["mcpServers"] = servers;
            }
            string existingCommand = ReadServerCommand(servers);
            bool already = servers.ContainsKey(ServerName);
            // Leave a working entry alone (never overwrite a token the user may have changed).
            if (already && string.Equals(existingCommand, corePath, StringComparison.OrdinalIgnoreCase)) return "already-configured";

            string token = already ? ReadServerToken(servers) : null;
            if (string.IsNullOrEmpty(token)) token = sharedToken;
            if (string.IsNullOrEmpty(token)) token = AddAgent(id);

            Dictionary<string, object> env = new Dictionary<string, object>();
            env["PAI_AGENT_TOKEN"] = token;
            Dictionary<string, object> entry = new Dictionary<string, object>();
            entry["type"] = "stdio";
            entry["command"] = corePath;
            entry["args"] = new object[] { "serve", vaultDir };
            entry["env"] = env;
            servers[ServerName] = entry;
            if (File.Exists(path)) Backup(path, "clients/" + (backupTag ?? id) + "/" + Path.GetFileName(path));
            string json = ser.Serialize(root);
            File.WriteAllText(path, json, new UTF8Encoding(false));
            return already ? "updated-existing" : "configured";
        }

        private void ConfigureClients()
        {
            if (o.NoClients) return;
            ConfigureCodex();
            clients["claude-code"] = ConfigureJsonClient("claude-code", Path.Combine(o.HomeDir, ".claude.json"),
                File.Exists(Path.Combine(o.HomeDir, ".claude.json")) || Directory.Exists(Path.Combine(o.HomeDir, ".claude")), "Claude Code");
            // Antigravity has used two global config locations across versions.
            // Write every existing config file; if none exists, follow the directory
            // that actually exists. All written files share one agent token.
            string geminiDir = Path.Combine(o.HomeDir, ".gemini");
            string agDir = Path.Combine(geminiDir, "antigravity");
            string agConfigPath = Path.Combine(geminiDir, "config", "mcp_config.json");
            string agLegacyPath = Path.Combine(agDir, "mcp_config.json");
            List<string> agPaths = new List<string>();
            if (File.Exists(agConfigPath)) agPaths.Add(agConfigPath);
            if (File.Exists(agLegacyPath)) agPaths.Add(agLegacyPath);
            if (agPaths.Count == 0)
            {
                if (Directory.Exists(agDir)) agPaths.Add(agLegacyPath);
                else if (Directory.Exists(geminiDir)) agPaths.Add(agConfigPath);
            }
            if (agPaths.Count == 0) clients["antigravity"] = "not-detected";
            else
            {
                string agToken = null;
                foreach (string p in agPaths) { agToken = ReadConfiguredToken(p); if (!string.IsNullOrEmpty(agToken)) break; }
                foreach (string p in agPaths)
                {
                    string backupTag = p == agLegacyPath ? "antigravity-legacy" : "antigravity";
                    string st = ConfigureJsonClient("antigravity", p, true, "Antigravity", agToken, backupTag);
                    if (string.IsNullOrEmpty(agToken)) agToken = ReadConfiguredToken(p);
                    MergeClientStatus(clients, "antigravity", st);
                }
            }
            if (Directory.Exists(Path.Combine(o.HomeDir, ".dsh")))
            {
                bool found = false;
                string profiles = Path.Combine(o.HomeDir, ".dsh", "profiles");
                if (Directory.Exists(profiles))
                {
                    foreach (string dir in Directory.GetDirectories(profiles))
                    {
                        string pkg = Path.Combine(dir, "package.json");
                        try
                        {
                            if (File.Exists(pkg) && File.ReadAllText(pkg, Encoding.UTF8).IndexOf("personalai-dsh", StringComparison.OrdinalIgnoreCase) >= 0) { found = true; break; }
                        }
                        catch { }
                    }
                }
                clients["dsh"] = found ? "kept-existing-plugin" : "present-not-configured";
            }
            else clients["dsh"] = "not-detected";
        }

        private void Shortcut(string lnkPath)
        {
            if (o.NoShortcuts) return;
            Directory.CreateDirectory(Path.GetDirectoryName(lnkPath));
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null) throw new InvalidOperationException("系统没有 WScript.Shell，无法创建快捷方式");
            object shell = Activator.CreateInstance(shellType);
            object sc = null;
            try
            {
                sc = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnkPath });
                Type t = sc.GetType();
                t.InvokeMember("TargetPath", BindingFlags.SetProperty, null, sc, new object[] { notebookPath });
                t.InvokeMember("Arguments", BindingFlags.SetProperty, null, sc, new object[] { "--vault " + Q(vaultDir) });
                t.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, sc, new object[] { o.AppDir });
                t.InvokeMember("IconLocation", BindingFlags.SetProperty, null, sc, new object[] { iconPath + ",0" });
                t.InvokeMember("Description", BindingFlags.SetProperty, null, sc, new object[] { "Personal AI 小本本 — 本地加密的 AI 长期记忆" });
                t.InvokeMember("Save", BindingFlags.InvokeMethod, null, sc, null);
            }
            catch (Exception ex)
            {
                Exception inner = ex;
                while (inner.InnerException != null) inner = inner.InnerException;
                throw new IOException("无法创建快捷方式 " + lnkPath + "：" + inner.Message, ex);
            }
            finally
            {
                if (sc != null) System.Runtime.InteropServices.Marshal.FinalReleaseComObject(sc);
                System.Runtime.InteropServices.Marshal.FinalReleaseComObject(shell);
            }
        }

        public static long CountFreshFootprint(Assembly asm)
        {
            // Two binaries + the icon + the empty encrypted vault created by
            // `init`. The optional semantic model is downloaded separately.
            long bytes = Gunzip(asm, "core.gz").LongLength
                       + Gunzip(asm, "notebook.gz").LongLength
                       + 53248L;
            using (Stream icon = asm.GetManifestResourceStream("personalai.ico"))
            {
                if (icon != null) bytes += icon.Length;
            }
            return bytes;
        }

        public static string FormatSize(long bytes)
        {
            return (bytes / (1024.0 * 1024.0)).ToString("0.0", CultureInfo.InvariantCulture) + " MB";
        }

        private static long DirectoryBytes(string path)
        {
            long total = 0;
            try
            {
                string[] files = Directory.GetFiles(path, "*", SearchOption.AllDirectories);
                for (int i = 0; i < files.Length; i++)
                {
                    try { total += new FileInfo(files[i]).Length; }
                    catch { }
                }
            }
            catch { }
            return total;
        }

        public Dictionary<string, object> RunInstall()
        {
#if DEBUG
            try { File.AppendAllText(Path.Combine(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location), "pai-setup-debug.log"), "RunInstall app=" + o.AppDir + " home=" + o.HomeDir + " desktop=" + o.DesktopDir + " start=" + o.StartMenuDir + "\n"); } catch { }
#endif
            stamp = DateTime.Now.ToString("yyyyMMdd-HHmmss");
            result["version"] = ProductVersion;
            result["app_dir"] = o.AppDir;
            result["started_at"] = DateTime.Now.ToString("o");
            try
            {
                Say("正在准备安装目录…", 6);
                Directory.CreateDirectory(o.AppDir);
                corePath = Path.Combine(o.AppDir, "personalai-core.exe");
                notebookPath = Path.Combine(o.AppDir, "personalai-notebook.exe");
                iconPath = Path.Combine(o.AppDir, "personalai.ico");
                vaultDir = Path.Combine(o.AppDir, "vault");
                backupRoot = Path.Combine(o.AppDir, "backups", "setup-" + stamp);
                Assembly asm = Assembly.GetExecutingAssembly();

                Dbg("step binaries start");
                Say("正在放置应用…", 16);
                Dictionary<string, object> installed = new Dictionary<string, object>();
                installed["core"] = PutBinary(asm, "core.gz", corePath, "binaries/personalai-core.exe");
                Dbg("core done " + installed["core"]);
                installed["notebook"] = PutBinary(asm, "notebook.gz", notebookPath, "binaries/personalai-notebook.exe");
                Dbg("notebook done " + installed["notebook"]);
                // The optional semantic model is intentionally not embedded:
                // the plugin settings download it only when the owner asks.
                PutIcon(asm);
                Dbg("icon done");
                result["installed"] = installed;

                Dbg("vault start");
                Say("正在解锁或创建你的本地记忆库…", 38);
                if (!Directory.Exists(vaultDir)) Directory.CreateDirectory(vaultDir);
                if (!File.Exists(Path.Combine(vaultDir, "vault.db")))
                {
                    vaultState = "created";
                    Run(Cli("init " + Q(vaultDir)), "初始化记忆库");
                }
                else vaultState = "existing";
                Dbg("vault state " + vaultState);
                Run(Cli("verify " + Q(vaultDir)), "校验记忆库");
                Dbg("verify done");
                result["vault"] = vaultState;

                Dbg("clients start");
                Say("正在连接这台电脑上的 AI 客户端…", 58);
                ConfigureClients();
                Dbg("clients done");
                result["clients"] = clients;

                Dbg("shortcuts start");
                Say("正在放好桌面和开始菜单入口…", 82);
                List<string> shortcuts = new List<string>();
                if (!o.NoShortcuts)
                {
                    string desktopLnk = Path.Combine(o.DesktopDir, "Personal AI 小本本.lnk");
                    Shortcut(desktopLnk);
                    shortcuts.Add(desktopLnk);
                    string startLnk = Path.Combine(o.StartMenuDir, "Personal AI 小本本.lnk");
                    Shortcut(startLnk);
                    shortcuts.Add(startLnk);
                }
                Dbg("shortcuts done");
                result["shortcuts"] = shortcuts;
                long occupied = DirectoryBytes(o.AppDir);
                for (int i = 0; i < shortcuts.Count; i++)
                {
                    try { occupied += new FileInfo(shortcuts[i]).Length; }
                    catch { }
                }
                result["installed_bytes"] = occupied;
                if (warnings.Count > 0) result["warnings"] = warnings;
                result["ok"] = true;
                result["finished_at"] = DateTime.Now.ToString("o");
                Say("装好了。", 100);
                Dbg("install success");
            }
            catch (Exception ex)
            {
                Dbg("CAUGHT " + ex.ToString());
                result["ok"] = false;
                result["error"] = ex.Message;
                result["finished_at"] = DateTime.Now.ToString("o");
            }
            try
            {
                if (Directory.Exists(o.AppDir))
                    File.WriteAllText(Path.Combine(o.AppDir, "install-result.json"), ser.Serialize(result), new UTF8Encoding(false));
            }
            catch (Exception writeError)
            {
                try { File.WriteAllText(Path.Combine(o.AppDir, "setup-result-write-error.txt"), writeError.ToString()); } catch { }
            }
            return result;
        }
    }

    internal sealed class ProgressLine : Control
    {
        private int value;
        public int Value
        {
            get { return value; }
            set { this.value = Math.Max(0, Math.Min(100, value)); Invalidate(); }
        }
        public ProgressLine()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer, true);
            TabStop = false;
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            Color track = Color.FromArgb(227, 232, 236);
            Color fill = Color.FromArgb(32, 93, 122);
            e.Graphics.Clear(track);
            int width = (int)Math.Round(ClientSize.Width * (value / 100.0));
            if (width > 0)
            {
                using (SolidBrush brush = new SolidBrush(fill))
                    e.Graphics.FillRectangle(brush, 0, 0, width, ClientSize.Height);
            }
        }
    }

    internal sealed class SetupForm : Form
    {
        private readonly Options o;
        private readonly Label status;
        private readonly ProgressLine bar;
        private readonly Button primary;
        private readonly Button close;
        private readonly Button browse;
        private readonly TextBox pathBox;
        private readonly long freshBytes;
        private bool installed = false;

        public SetupForm(Options options)
        {
            o = options;
            freshBytes = Installer.CountFreshFootprint(Assembly.GetExecutingAssembly());
            Color bg = Color.FromArgb(249, 249, 247);
            Color ink = Color.FromArgb(27, 35, 43);
            Color sub = Color.FromArgb(83, 94, 106);
            Color muted = Color.FromArgb(113, 124, 136);
            Color accent = Color.FromArgb(32, 93, 122);
            Color line = Color.FromArgb(223, 228, 232);

            Text = "Personal AI 小本本 · 安装";
            ClientSize = new Size(720, 690);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = bg;
            Font = new Font("Microsoft YaHei UI", 10f, FontStyle.Regular, GraphicsUnit.Point);
            try
            {
                using (Stream iconStream = Assembly.GetExecutingAssembly().GetManifestResourceStream("personalai.png"))
                using (Image source = Image.FromStream(iconStream))
                using (Bitmap small = new Bitmap(source, 32, 32))
                {
                    IntPtr handle = small.GetHicon();
                    try
                    {
                        using (Icon borrowed = Icon.FromHandle(handle)) Icon = (Icon)borrowed.Clone();
                    }
                    finally { Native.DestroyIcon(handle); }
                }
            }
            catch { }

            try
            {
                using (Stream iconStream = Assembly.GetExecutingAssembly().GetManifestResourceStream("personalai.png"))
                using (Image source = Image.FromStream(iconStream))
                {
                    PictureBox logo = new PictureBox();
                    logo.Image = new Bitmap(source);
                    logo.SetBounds(40, 29, 48, 48);
                    logo.SizeMode = PictureBoxSizeMode.Zoom;
                    logo.TabStop = false;
                    Controls.Add(logo);
                }
            }
            catch { }

            Label title = AddLabel(this, "Personal AI 小本本", 100, 28, 400, 31, 18f, FontStyle.Bold, ink);
            AddLabel(this, "版本 " + Installer.ProductVersion + " · 安装程序", 101, 61, 360, 22, 9.5f, FontStyle.Regular, muted);
            Label localNote = AddLabel(this, "本地运行 · 无需注册 · 无需管理员权限", 360, 40, 320, 24, 9f, FontStyle.Regular, muted);
            localNote.TextAlign = ContentAlignment.MiddleRight;

            Panel divider = new Panel();
            divider.BackColor = line;
            divider.SetBounds(40, 103, 640, 1);
            Controls.Add(divider);

            AddLabel(this, "让常用 AI 记得住，也让你管得住。", 40, 123, 640, 32, 16f, FontStyle.Bold, ink);
            Label intro = AddLabel(this, "装好小本本窗口、桌面入口和加密记忆库，并连接已安装的 Codex、Claude Code、Antigravity。\n只用 DSH？DSH 直接用插件，不用下这个安装包。已有记忆和配置会保留。", 40, 160, 640, 50, 10f, FontStyle.Regular, sub);
            intro.AutoEllipsis = false;

            AddLabel(this, "安装位置", 40, 224, 240, 24, 10.5f, FontStyle.Bold, ink);
            pathBox = new TextBox();
            pathBox.Text = o.AppDir;
            pathBox.Font = new Font("Microsoft YaHei UI", 10.5f, FontStyle.Regular, GraphicsUnit.Point);
            pathBox.ForeColor = ink;
            pathBox.BackColor = Color.White;
            pathBox.BorderStyle = BorderStyle.FixedSingle;
            pathBox.SetBounds(40, 254, 525, 34);
            Controls.Add(pathBox);

            browse = new Button();
            browse.Text = "选择文件夹…";
            browse.Font = new Font("Microsoft YaHei UI", 10f, FontStyle.Regular, GraphicsUnit.Point);
            browse.BackColor = Color.FromArgb(232, 238, 242);
            browse.ForeColor = accent;
            browse.FlatStyle = FlatStyle.Flat;
            browse.FlatAppearance.BorderSize = 0;
            browse.FlatAppearance.MouseOverBackColor = Color.FromArgb(220, 231, 237);
            browse.FlatAppearance.MouseDownBackColor = Color.FromArgb(207, 222, 230);
            browse.Cursor = Cursors.Hand;
            browse.SetBounds(578, 252, 102, 38);
            browse.Click += delegate { ChooseFolder(); };
            Controls.Add(browse);

            AddLabel(this, "可以装到任意有写入权限的文件夹；不会写入系统目录。", 40, 296, 640, 22, 9f, FontStyle.Regular, muted);

            AddLabel(this, "安装后占用", 40, 333, 110, 24, 10f, FontStyle.Bold, ink);
            AddLabel(this, "约 " + Installer.FormatSize(freshBytes), 139, 333, 180, 24, 10f, FontStyle.Bold, accent);
            AddLabel(this, "含两个程序、图标和一份新建的空白记忆库；以后记下的内容会随使用增加。", 40, 359, 640, 22, 9f, FontStyle.Regular, muted);

            Panel divider2 = new Panel();
            divider2.BackColor = line;
            divider2.SetBounds(40, 394, 640, 1);
            Controls.Add(divider2);

            AddLabel(this, "会为你准备好", 40, 410, 300, 24, 10.5f, FontStyle.Bold, ink);
            AddLabel(this, "桌面入口", 40, 446, 130, 22, 9.8f, FontStyle.Bold, ink);
            AddLabel(this, "双击「Personal AI 小本本」就能打开。", 174, 446, 506, 22, 9.5f, FontStyle.Regular, sub);
            AddLabel(this, "本地记忆库", 40, 475, 130, 22, 9.8f, FontStyle.Bold, ink);
            AddLabel(this, "新建一份加密小本本，原有记忆保留不覆盖。", 174, 475, 506, 22, 9.5f, FontStyle.Regular, sub);
            AddLabel(this, "常用 AI 连接", 40, 504, 130, 22, 9.8f, FontStyle.Bold, ink);
            AddLabel(this, "只自动连接已安装的 Codex、Claude Code、Antigravity；不碰 DSH 插件。", 174, 504, 506, 22, 9.5f, FontStyle.Regular, sub);

            status = AddLabel(this, "准备好了。确认位置后点「一键安装」。", 40, 551, 640, 24, 10f, FontStyle.Regular, sub);
            status.AutoEllipsis = true;

            bar = new ProgressLine();
            bar.SetBounds(40, 582, 640, 6);
            Controls.Add(bar);

            AddLabel(this, "本地加密 · 无需注册", 40, 617, 290, 24, 9f, FontStyle.Regular, muted);

            close = new Button();
            close.Text = "先不装";
            close.Font = new Font("Microsoft YaHei UI", 10f, FontStyle.Regular, GraphicsUnit.Point);
            close.ForeColor = sub;
            close.BackColor = bg;
            close.FlatStyle = FlatStyle.Flat;
            close.FlatAppearance.BorderSize = 0;
            close.FlatAppearance.MouseOverBackColor = Color.FromArgb(233, 238, 241);
            close.FlatAppearance.MouseDownBackColor = Color.FromArgb(222, 230, 235);
            close.Cursor = Cursors.Hand;
            close.SetBounds(376, 609, 94, 42);
            close.Click += delegate { Close(); };
            Controls.Add(close);

            primary = new Button();
            primary.Text = "一键安装";
            primary.Font = new Font("Microsoft YaHei UI", 10.5f, FontStyle.Bold, GraphicsUnit.Point);
            primary.BackColor = accent;
            primary.ForeColor = Color.White;
            primary.FlatStyle = FlatStyle.Flat;
            primary.FlatAppearance.BorderSize = 0;
            primary.FlatAppearance.MouseOverBackColor = Color.FromArgb(43, 112, 144);
            primary.FlatAppearance.MouseDownBackColor = Color.FromArgb(24, 76, 101);
            primary.Cursor = Cursors.Hand;
            primary.SetBounds(486, 609, 194, 42);
            primary.Click += OnPrimary;
            Controls.Add(primary);
        }

        private static Label AddLabel(Control parent, string text, int x, int y, int width, int height, float size, FontStyle style, Color color)
        {
            Label label = new Label();
            label.Text = text;
            label.AutoSize = false;
            label.UseMnemonic = false;
            label.SetBounds(x, y, width, height);
            label.Font = new Font("Microsoft YaHei UI", size, style, GraphicsUnit.Point);
            label.ForeColor = color;
            label.BackColor = Color.Transparent;
            label.TextAlign = ContentAlignment.MiddleLeft;
            parent.Controls.Add(label);
            return label;
        }

        private void ChooseFolder()
        {
            using (FolderBrowserDialog dialog = new FolderBrowserDialog())
            {
                dialog.Description = "选择 Personal AI 小本本的安装位置";
                dialog.ShowNewFolderButton = true;
                try { dialog.SelectedPath = Path.GetFullPath(o.AppDir); } catch { }
                if (dialog.ShowDialog(this) == DialogResult.OK) pathBox.Text = dialog.SelectedPath;
            }
        }

        private bool ConfirmFolder()
        {
            string chosen = pathBox.Text.Trim().Trim('"');
            try
            {
                chosen = Path.GetFullPath(Environment.ExpandEnvironmentVariables(chosen));
                if (Path.GetPathRoot(chosen).TrimEnd('\\') == chosen.TrimEnd('\\'))
                    throw new InvalidOperationException("不能直接装到磁盘根目录，请选一个文件夹。");
                if (File.Exists(chosen)) throw new InvalidOperationException("这个位置是一个文件，请换一个文件夹。");
                Directory.CreateDirectory(chosen);
                string probe = Path.Combine(chosen, ".personalai-write-check-" + Guid.NewGuid().ToString("N") + ".tmp");
                try
                {
                    File.WriteAllText(probe, "ok");
                }
                finally
                {
                    try { if (File.Exists(probe)) File.Delete(probe); } catch { }
                }
                o.AppDir = chosen;
                pathBox.Text = chosen;
                return true;
            }
            catch (Exception ex)
            {
                MessageBox.Show(this, "这个位置不能安装：\n\n" + ex.Message + "\n\n请换一个有写入权限的文件夹。", "Personal AI 小本本", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return false;
            }
        }

        private void OnPrimary(object sender, EventArgs e)
        {
            if (installed)
            {
                try
                {
                    Process.Start(Path.Combine(o.AppDir, "personalai-notebook.exe"), "--vault " + Installer.Q(Path.Combine(o.AppDir, "vault")));
                }
                catch (Exception ex) { MessageBox.Show(this, "小本本没能打开：" + ex.Message, "Personal AI 小本本"); }
                return;
            }
            if (!ConfirmFolder()) return;
            primary.Enabled = false;
            close.Enabled = false;
            browse.Enabled = false;
            pathBox.ReadOnly = true;
            pathBox.BackColor = Color.FromArgb(242, 244, 245);
            primary.Text = "正在安装…";
            Installed(Installer.ProductVersion);
        }

        private void Installed(string version)
        {
            Installer inst = new Installer(o, delegate(string message, int percent)
            {
                status.Text = message;
                bar.Value = percent;
                Application.DoEvents();
            });
            Dictionary<string, object> result = inst.RunInstall();
            if (result.ContainsKey("ok") && result["ok"] is bool && (bool)result["ok"])
            {
                installed = true;
                long occupied = 0;
                try { if (result.ContainsKey("installed_bytes")) occupied = Convert.ToInt64(result["installed_bytes"]); }
                catch { }
                string connected = "这台电脑上暂未检测到可自动连接的客户端。";
                if (result.ContainsKey("clients"))
                {
                    Dictionary<string, object> c = result["clients"] as Dictionary<string, object>;
                    if (c != null)
                    {
                        List<string> names = new List<string>();
                        foreach (string id in new string[] { "codex", "claude-code", "antigravity" })
                        {
                            object s;
                            if (c.TryGetValue(id, out s) && s != null && (string)s != "not-detected")
                                names.Add(id == "claude-code" ? "Claude Code" : (id == "codex" ? "Codex" : "Antigravity"));
                        }
                        if (names.Count > 0) connected = "已连接 " + names.Count + " 个常用客户端（" + string.Join("、", names.ToArray()) + "）。";
                    }
                }
                status.Text = "装好了。当前占用 " + (occupied > 0 ? Installer.FormatSize(occupied) : "约 " + Installer.FormatSize(freshBytes)) + "。" + connected;
                primary.Text = "打开小本本";
                primary.Enabled = true;
                close.Text = "完成";
                close.Enabled = true;
                return;
            }
            string error = result.ContainsKey("error") ? Convert.ToString(result["error"]) : "未知错误";
            status.Text = "这一下没装成：" + error;
            MessageBox.Show(this, "安装没有完成。\n\n" + error + "\n\n没有改动你的已有记忆。", "Personal AI 小本本", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            primary.Text = "再试一次";
            primary.Enabled = true;
            close.Enabled = true;
            browse.Enabled = true;
            pathBox.ReadOnly = false;
            pathBox.BackColor = Color.White;
        }
    }

    internal static class Program
    {
        private static Options Parse(string[] args)
        {
            Options o = new Options();
            foreach (string a in args)
            {
                if (a == "--silent") o.Silent = true;
                else if (a == "--no-clients") o.NoClients = true;
                else if (a == "--no-shortcuts") o.NoShortcuts = true;
                else if (a.StartsWith("--app-dir=")) o.AppDir = Path.GetFullPath(a.Substring("--app-dir=".Length));
                else if (a.StartsWith("--home-dir=")) o.HomeDir = Path.GetFullPath(a.Substring("--home-dir=".Length));
                else if (a.StartsWith("--desktop-dir=")) o.DesktopDir = Path.GetFullPath(a.Substring("--desktop-dir=".Length));
                else if (a.StartsWith("--start-menu-dir=")) o.StartMenuDir = Path.GetFullPath(a.Substring("--start-menu-dir=".Length));
            }
            return o;
        }

        [STAThread]
        private static int Main(string[] args)
        {
            Options o = Parse(args);
#if DEBUG
            try { File.AppendAllText(Path.Combine(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location), "pai-setup-debug.log"), "Main args=" + string.Join(",", args) + " app=" + o.AppDir + " silent=" + o.Silent + "\n"); } catch { }
#endif
            if (o.Silent)
            {
                try
                {
                    Dictionary<string, object> r = new Installer(o, null).RunInstall();
                    bool ok = r.ContainsKey("ok") && r["ok"] is bool && (bool)r["ok"];
                    return ok ? 0 : 1;
                }
                catch (Exception ex)
                {
                    try { Console.Error.WriteLine(ex.ToString()); } catch { }
                    try
                    {
                        Directory.CreateDirectory(o.AppDir);
                        File.WriteAllText(Path.Combine(o.AppDir, "setup-crash.txt"), ex.ToString());
                    }
                    catch { }
                    return 1;
                }
            }
            try { Native.SetProcessDPIAware(); } catch { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SetupForm(o));
            return 0;
        }
    }
}
