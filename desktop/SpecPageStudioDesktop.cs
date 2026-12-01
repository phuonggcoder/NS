using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace SpecPageStudioDesktop
{
    public class LauncherForm : Form
    {
        private Label statusLabel;
        private Label pathLabel;
        private Button openAppBtn;
        private Button openDataBtn;
        private Button stopBtn;
        private Process serverProcess;
        private int serverPort;
        private string projectRoot;
        private string userDataDir;
        private readonly StringBuilder stderrBuffer = new StringBuilder();

        public LauncherForm()
        {
            this.Text = "SpecPage Studio PC (Windows)";
            this.Size = new Size(540, 325);
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Color.FromArgb(248, 250, 252);
            this.Font = new Font("Segoe UI", 9.5F);

            try
            {
                this.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
            catch
            {
            }

            Label titleLbl = new Label();
            titleLbl.Text = "SpecPage Studio — Phần mềm Thiết kế Web & AI";
            titleLbl.Font = new Font("Segoe UI", 13F, FontStyle.Bold);
            titleLbl.ForeColor = Color.FromArgb(15, 23, 42);
            titleLbl.Location = new Point(22, 20);
            titleLbl.Size = new Size(480, 28);
            this.Controls.Add(titleLbl);

            Label subLbl = new Label();
            subLbl.Text = "Công cụ nhận dự án thiết kế web cho khách hàng (16 ngành nghề + AI + Menu QR)";
            subLbl.ForeColor = Color.FromArgb(71, 85, 105);
            subLbl.Location = new Point(22, 50);
            subLbl.Size = new Size(485, 22);
            this.Controls.Add(subLbl);

            statusLabel = new Label();
            statusLabel.Text = "Đang khởi động máy chủ nội bộ...";
            statusLabel.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            statusLabel.ForeColor = Color.FromArgb(29, 78, 216);
            statusLabel.Location = new Point(22, 88);
            statusLabel.Size = new Size(480, 24);
            this.Controls.Add(statusLabel);

            pathLabel = new Label();
            pathLabel.Text = "";
            pathLabel.ForeColor = Color.FromArgb(100, 116, 139);
            pathLabel.Font = new Font("Segoe UI", 8.5F);
            pathLabel.Location = new Point(22, 115);
            pathLabel.Size = new Size(480, 44);
            this.Controls.Add(pathLabel);

            openAppBtn = new Button();
            openAppBtn.Text = "Mở Phần mềm Studio";
            openAppBtn.Enabled = false;
            openAppBtn.BackColor = Color.FromArgb(0, 122, 255);
            openAppBtn.ForeColor = Color.White;
            openAppBtn.FlatStyle = FlatStyle.Flat;
            openAppBtn.FlatAppearance.BorderSize = 0;
            openAppBtn.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            openAppBtn.Location = new Point(22, 178);
            openAppBtn.Size = new Size(230, 42);
            openAppBtn.Click += delegate { LaunchAppWindow(); };
            this.Controls.Add(openAppBtn);

            openDataBtn = new Button();
            openDataBtn.Text = "Mở Thư mục Dự án";
            openDataBtn.BackColor = Color.White;
            openDataBtn.ForeColor = Color.FromArgb(30, 41, 59);
            openDataBtn.FlatStyle = FlatStyle.Flat;
            openDataBtn.Location = new Point(268, 178);
            openDataBtn.Size = new Size(232, 42);
            openDataBtn.Click += delegate
            {
                if (!string.IsNullOrEmpty(userDataDir) && Directory.Exists(userDataDir))
                {
                    Process.Start("explorer.exe", userDataDir);
                }
            };
            this.Controls.Add(openDataBtn);

            stopBtn = new Button();
            stopBtn.Text = "Thoát & Tắt Máy chủ";
            stopBtn.BackColor = Color.FromArgb(241, 245, 249);
            stopBtn.ForeColor = Color.FromArgb(185, 28, 28);
            stopBtn.FlatStyle = FlatStyle.Flat;
            stopBtn.Location = new Point(22, 234);
            stopBtn.Size = new Size(478, 34);
            stopBtn.Click += delegate { this.Close(); };
            this.Controls.Add(stopBtn);

            this.FormClosing += delegate { StopServer(); };
            this.Shown += delegate { StartBackendAsync(); };
        }

        private static string ResolveProjectRoot()
        {
            string exeDir = AppDomain.CurrentDomain.BaseDirectory;
            string[] candidates = new string[]
            {
                exeDir,
                Path.GetFullPath(Path.Combine(exeDir, "..")),
                Path.GetFullPath(Path.Combine(exeDir, "..\\..")),
                Environment.CurrentDirectory
            };
            for (int i = 0; i < candidates.Length; i++)
            {
                string c = candidates[i];
                if (File.Exists(Path.Combine(c, "server.mjs")))
                {
                    return c;
                }
            }
            return null;
        }

        private static string ResolveNodeBinary(out bool needsElectronEnv)
        {
            needsElectronEnv = false;
            string exeDir = AppDomain.CurrentDomain.BaseDirectory;
            string[] fixedCandidates = new string[]
            {
                Path.Combine(exeDir, "runtime\\node.exe"),
                Path.Combine(exeDir, "node.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "nodejs\\node.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "nodejs\\node.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs\\nodejs\\node.exe")
            };
            for (int i = 0; i < fixedCandidates.Length; i++)
            {
                if (File.Exists(fixedCandidates[i])) return fixedCandidates[i];
            }

            string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
            string[] pathParts = pathEnv.Split(';');
            for (int i = 0; i < pathParts.Length; i++)
            {
                string dir = pathParts[i].Trim();
                if (string.IsNullOrEmpty(dir)) continue;
                string candidate = Path.Combine(dir, "node.exe");
                if (File.Exists(candidate)) return candidate;
            }

            string agy = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Programs\\Antigravity IDE\\Antigravity IDE.exe"
            );
            if (File.Exists(agy))
            {
                needsElectronEnv = true;
                return agy;
            }
            return null;
        }

        private static int FindFreePort()
        {
            TcpListener listener = new TcpListener(IPAddress.Loopback, 0);
            listener.Start();
            int port = ((IPEndPoint)listener.LocalEndpoint).Port;
            listener.Stop();
            return port;
        }

        private void StartBackendAsync()
        {
            projectRoot = ResolveProjectRoot();
            userDataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "SpecPageStudio"
            );
            string dataDir = Path.Combine(userDataDir, "data");
            string publicDir = Path.Combine(userDataDir, "public");
            Directory.CreateDirectory(dataDir);
            Directory.CreateDirectory(publicDir);

            if (string.IsNullOrEmpty(projectRoot))
            {
                statusLabel.ForeColor = Color.FromArgb(185, 28, 28);
                statusLabel.Text = "Chưa tìm thấy tệp server.mjs của SpecPage Studio.";
                pathLabel.Text = "Hãy giải nén toàn bộ gói SpecPageStudio-Windows-PC.zip hoặc dùng bản Portable .exe độc lập.";
                return;
            }

            bool needsElectronEnv;
            string nodeExe = ResolveNodeBinary(out needsElectronEnv);
            if (string.IsNullOrEmpty(nodeExe))
            {
                statusLabel.ForeColor = Color.FromArgb(185, 28, 28);
                statusLabel.Text = "Máy chưa có Node.js runtime.";
                pathLabel.Text = "Hãy dùng bản SpecPage-Studio-Portable.exe hoặc cài Node.js 22+ tại https://nodejs.org/";
                return;
            }

            serverPort = FindFreePort();
            pathLabel.Text = "Dữ liệu dự án lưu tại: " + userDataDir;

            Thread worker = new Thread(delegate()
            {
                try
                {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = nodeExe;
                    psi.Arguments = "\"" + Path.Combine(projectRoot, "server.mjs") + "\"";
                    psi.WorkingDirectory = projectRoot;
                    psi.UseShellExecute = false;
                    psi.CreateNoWindow = true;
                    psi.RedirectStandardError = true;
                    psi.EnvironmentVariables["PORT"] = serverPort.ToString();
                    psi.EnvironmentVariables["HOST"] = "127.0.0.1";
                    psi.EnvironmentVariables["DATA_DIR"] = dataDir;
                    psi.EnvironmentVariables["PUBLIC_DIR"] = publicDir;
                    psi.EnvironmentVariables["SPECPAGE_DESKTOP"] = "1";
                    if (needsElectronEnv)
                    {
                        psi.EnvironmentVariables["ELECTRON_RUN_AS_NODE"] = "1";
                    }

                    serverProcess = new Process();
                    serverProcess.StartInfo = psi;
                    serverProcess.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e)
                    {
                        if (!string.IsNullOrEmpty(e.Data))
                        {
                            lock (stderrBuffer)
                            {
                                if (stderrBuffer.Length < 1000) stderrBuffer.AppendLine(e.Data);
                            }
                        }
                    };
                    serverProcess.Start();
                    serverProcess.BeginErrorReadLine();

                    bool ready = false;
                    string healthUrl = string.Format("http://127.0.0.1:{0}/api/health", serverPort);
                    for (int attempt = 0; attempt < 35; attempt++)
                    {
                        if (serverProcess.HasExited)
                        {
                            break;
                        }
                        try
                        {
                            HttpWebRequest req = (HttpWebRequest)WebRequest.Create(healthUrl);
                            req.Timeout = 500;
                            using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                            {
                                if (resp.StatusCode == HttpStatusCode.OK)
                                {
                                    ready = true;
                                    break;
                                }
                            }
                        }
                        catch
                        {
                            Thread.Sleep(200);
                        }
                    }

                    this.BeginInvoke((MethodInvoker)delegate
                    {
                        if (ready)
                        {
                            statusLabel.ForeColor = Color.FromArgb(21, 128, 61);
                            statusLabel.Text = string.Format("Sẵn sàng tại http://127.0.0.1:{0}", serverPort);
                            openAppBtn.Enabled = true;
                            LaunchAppWindow();
                        }
                        else
                        {
                            statusLabel.ForeColor = Color.FromArgb(185, 28, 28);
                            statusLabel.Text = "Không thể kết nối máy chủ nội bộ.";
                            string errMsg;
                            lock (stderrBuffer)
                            {
                                errMsg = stderrBuffer.ToString().Trim();
                            }
                            if (!string.IsNullOrEmpty(errMsg))
                            {
                                pathLabel.Text = "Chi tiết lỗi: " + errMsg;
                            }
                        }
                    });
                }
                catch (Exception ex)
                {
                    this.BeginInvoke((MethodInvoker)delegate
                    {
                        statusLabel.ForeColor = Color.FromArgb(185, 28, 28);
                        statusLabel.Text = "Lỗi khởi động: " + ex.Message;
                    });
                }
            });
            worker.IsBackground = true;
            worker.Start();
        }

        private void LaunchAppWindow()
        {
            string url = string.Format("http://127.0.0.1:{0}/", serverPort);
            string[] browserAppCandidates = new string[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft\\Edge\\Application\\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google\\Chrome\\Application\\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Google\\Chrome\\Application\\chrome.exe")
            };

            for (int i = 0; i < browserAppCandidates.Length; i++)
            {
                if (File.Exists(browserAppCandidates[i]))
                {
                    Process.Start(browserAppCandidates[i], "--app=" + url + " --window-size=1440,900");
                    return;
                }
            }
            Process.Start(url);
        }

        private void StopServer()
        {
            try
            {
                if (serverProcess != null && !serverProcess.HasExited)
                {
                    serverProcess.Kill();
                }
            }
            catch
            {
            }
        }

        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new LauncherForm());
        }
    }
}
