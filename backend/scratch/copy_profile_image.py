import os
import shutil

artifact_dir = "/Users/rohitroy/.gemini/antigravity-ide/brain/22175519-7864-4bbb-b3f0-945cbbf12a7a"
frontend_public = "/Users/rohitroy/Desktop/AI class room tools/frontend/public"
frontend_assets = "/Users/rohitroy/Desktop/AI class room tools/frontend/src/assets"

def main():
    if not os.path.exists(artifact_dir):
        print("Artifact dir does not exist")
        return
        
    # List files ending with .png or .jpg in artifact dir
    files = [f for f in os.listdir(artifact_dir) if f.startswith("media__") and (f.endswith(".png") or f.endswith(".jpg") or f.endswith(".jpeg"))]
    if not files:
        print("No media files found in artifact dir")
        return
        
    # Get the latest file by modification time
    files.sort(key=lambda x: os.path.getmtime(os.path.join(artifact_dir, x)), reverse=True)
    latest_file = files[0]
    src_path = os.path.join(artifact_dir, latest_file)
    print(f"Latest media file: {latest_file} ({os.path.getsize(src_path)} bytes)")
    
    os.makedirs(frontend_public, exist_ok=True)
    os.makedirs(frontend_assets, exist_ok=True)
    
    shutil.copy2(src_path, os.path.join(frontend_public, "profile.png"))
    shutil.copy2(src_path, os.path.join(frontend_assets, "profile.png"))
    print("Copied to frontend public and assets as profile.png")

if __name__ == "__main__":
    main()
