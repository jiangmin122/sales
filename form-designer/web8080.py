# 简易本地网站，监听 8080 端口
from http.server import HTTPServer, SimpleHTTPRequestHandler

# 监听本地所有IP，端口8080
server_address = ("0.0.0.0", 8080)
httpd = HTTPServer(server_address, SimpleHTTPRequestHandler)

print("网站已启动，运行在 http://192.168.2.237:8080")
print("不要关闭这个窗口，关闭就无法访问")
httpd.serve_forever()