using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Windows.Forms;

[assembly: AssemblyTitle("Personal AI 小本本 · 安装程序")]
[assembly: AssemblyProduct("Personal AI Memory")]
[assembly: AssemblyVersion("0.3.0.0")]
[assembly: AssemblyFileVersion("0.3.0.0")]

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
    }

    internal sealed class Installer
    {
        public const string ProductVersion = "0.3.0";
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

        private void ConfigureJsonClient(string id, string path, bool detected, string label)
        {
            if (!detected) { clients[id] = "not-detected"; return; }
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
            if (servers.ContainsKey(ServerName)) { clients[id] = "already-configured"; return; }
            string token = AddAgent(id);
            Dictionary<string, object> env = new Dictionary<string, object>();
            env["PAI_AGENT_TOKEN"] = token;
            Dictionary<string, object> entry = new Dictionary<string, object>();
            entry["type"] = "stdio";
            entry["command"] = corePath;
            entry["args"] = new object[] { "serve", vaultDir };
            entry["env"] = env;
            servers[ServerName] = entry;
            if (File.Exists(path)) Backup(path, "clients/" + id + "/" + Path.GetFileName(path));
            string json = ser.Serialize(root);
            File.WriteAllText(path, json, new UTF8Encoding(false));
            clients[id] = "configured";
        }

        private void ConfigureClients()
        {
            if (o.NoClients) return;
            ConfigureCodex();
            ConfigureJsonClient("claude-code", Path.Combine(o.HomeDir, ".claude.json"),
                File.Exists(Path.Combine(o.HomeDir, ".claude.json")) || Directory.Exists(Path.Combine(o.HomeDir, ".claude")), "Claude Code");
            ConfigureJsonClient("antigravity", Path.Combine(o.HomeDir, ".gemini", "config", "mcp_config.json"),
                File.Exists(Path.Combine(o.HomeDir, ".gemini", "config", "mcp_config.json")) || Directory.Exists(Path.Combine(o.HomeDir, ".gemini", "antigravity")), "Antigravity");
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

    internal sealed class SetupForm : Form
    {
        private readonly Options o;
        private readonly Label status;
        private readonly ProgressBar bar;
        private readonly Button primary;
        private readonly Button close;
        private bool installed = false;

        public SetupForm(Options options)
        {
            o = options;
            Text = "Personal AI 小本本 · 安装";
            ClientSize = new Size(690, 500);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(247, 245, 239);
            Font = new Font("Microsoft YaHei UI", 10.5f, FontStyle.Regular, GraphicsUnit.Point);
            try { Icon = new Icon(Assembly.GetExecutingAssembly().GetManifestResourceStream("personalai.ico")); } catch { }

            Panel top = new Panel();
            top.BackColor = Color.FromArgb(19, 42, 69);
            top.SetBounds(0, 0, 690, 156);
            Controls.Add(top);
            Label small = new Label();
            small.Text = "PERSONAL AI MEMORY  ·  WINDOWS";
            small.ForeColor = Color.FromArgb(144, 202, 235);
            small.Font = new Font("Segoe UI", 9f, FontStyle.Bold, GraphicsUnit.Point);
            small.AutoSize = true;
            small.Location = new Point(42, 24);
            top.Controls.Add(small);
            Label title = new Label();
            title.Text = "把你的 AI 长期记忆，\n装进这台电脑。";
            title.ForeColor = Color.White;
            title.Font = new Font("Microsoft YaHei UI", 24f, FontStyle.Bold, GraphicsUnit.Point);
            title.AutoSize = true;
            title.Location = new Point(36, 49);
            top.Controls.Add(title);

            Label intro = new Label();
            intro.Text = "一次装好，常用 AI 共用一本；数据只留在这台电脑上。\n已有记忆库和配置不会被覆盖。";
            intro.ForeColor = Color.FromArgb(46, 57, 70);
            intro.Font = new Font("Microsoft YaHei UI", 12f, FontStyle.Regular, GraphicsUnit.Point);
            intro.AutoSize = true;
            intro.Location = new Point(42, 187);
            Controls.Add(intro);

            string[] lines = {
                "● 安装小本本窗口 —— 桌面双击就能打开",
                "● 创建或保留你的加密记忆库",
                "● 自动连接已安装的 Codex、Claude Code、Antigravity"
            };
            int y = 264;
            foreach (string line in lines)
            {
                Label l = new Label();
                l.Text = line;
                l.ForeColor = Color.FromArgb(58, 70, 84);
                l.AutoSize = true;
                l.Location = new Point(46, y);
                Controls.Add(l);
                y += 31;
            }

            status = new Label();
            status.Text = "准备好了。点一下，剩下的交给它。";
            status.ForeColor = Color.FromArgb(31, 86, 120);
            status.AutoSize = true;
            status.Location = new Point(46, 374);
            Controls.Add(status);

            bar = new ProgressBar();
            bar.Minimum = 0;
            bar.Maximum = 100;
            bar.Style = ProgressBarStyle.Continuous;
            bar.SetBounds(46, 403, 598, 8);
            Controls.Add(bar);

            primary = new Button();
            primary.Text = "一键安装";
            primary.BackColor = Color.FromArgb(18, 53, 88);
            primary.ForeColor = Color.White;
            primary.FlatStyle = FlatStyle.Flat;
            primary.FlatAppearance.BorderSize = 0;
            primary.Font = new Font("Microsoft YaHei UI", 11f, FontStyle.Bold, GraphicsUnit.Point);
            primary.SetBounds(46, 429, 178, 48);
            primary.Click += OnPrimary;
            Controls.Add(primary);

            close = new Button();
            close.Text = "先不装";
            close.BackColor = Color.FromArgb(232, 229, 220);
            close.ForeColor = Color.FromArgb(62, 74, 88);
            close.FlatStyle = FlatStyle.Flat;
            close.FlatAppearance.BorderSize = 0;
            close.SetBounds(236, 429, 104, 48);
            close.Click += delegate { Close(); };
            Controls.Add(close);

            Label foot = new Label();
            foot.Text = "本地运行 · 无需注册 · 不需要管理员权限";
            foot.ForeColor = Color.FromArgb(112, 122, 134);
            foot.Font = new Font("Microsoft YaHei UI", 9f, FontStyle.Regular, GraphicsUnit.Point);
            foot.AutoSize = true;
            foot.Location = new Point(374, 444);
            Controls.Add(foot);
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
            primary.Enabled = false;
            close.Enabled = false;
            Installed(Installer_Version());
        }

        private string Installer_Version() { return "0.3.0"; }

        private void Installed(string version)
        {
            Installer inst = new Installer(o, delegate(string message, int percent)
            {
                status.Text = message;
                bar.Value = Math.Max(0, Math.Min(100, percent));
                Application.DoEvents();
            });
            Dictionary<string, object> result = inst.RunInstall();
            if (result.ContainsKey("ok") && result["ok"] is bool && (bool)result["ok"])
            {
                installed = true;
                string connected = "";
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
                        if (names.Count > 0) connected = " 已连接 " + string.Join("、", names.ToArray()) + "。";
                    }
                }
                status.Text = "装好了，小本本已经在桌面上。" + connected;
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
