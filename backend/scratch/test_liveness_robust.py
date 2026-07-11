import sys
import os
import cv2
import numpy as np

# Add backend to path
backend_path = "/Users/rohitroy/Desktop/AI class room tools/backend"
sys.path.append(backend_path)

from routes.attendance_routes import _advanced_liveness_check, _detect_faces_haar

def run_tests():
    print("--- RUNNING ROBUST LIVENESS DETECTION UNIT TESTS ---")
    image_path = "/Users/rohitroy/.gemini/antigravity-ide/brain/22175519-7864-4bbb-b3f0-945cbbf12a7a/media__1780602158682.jpg"
    img = cv2.imread(image_path)
    if img is None:
        print(f"❌ Error: Could not read test image at {image_path}")
        return
        
    faces = _detect_faces_haar(img)
    if len(faces) == 0:
        print("❌ Error: No face detected in the test image to perform testing.")
        return
        
    fx, fy, fw, fh = faces[0]
    print(f"✓ Detected face in test image at: {fx, fy, fw, fh}")
    
    # Test 1: Smile Challenge
    print("\n--- Test 1: Smile Challenge (Static fallback test) ---")
    # A static face doesn't smile, but let's test if the function executes without crash
    passed, reason = _advanced_liveness_check(img, img, "smile")
    print(f"Result: passed={passed}, reason={reason}")
    
    # Test 2: Blink Challenge (Simulating a blink by blacking out the eyes)
    print("\n--- Test 2: Blink Challenge ---")
    # Create action image by blacking out the eye region of the face (rows 25% to 55%)
    img_blink = img.copy()
    face_roi = img_blink[fy:fy+fh, fx:fx+fw]
    h_roi, w_roi = face_roi.shape[:2]
    y1, y2 = int(h_roi * 0.25), int(h_roi * 0.55)
    # Fill the eye region with skin color or darken it significantly to simulate closed eyes
    face_roi[y1:y2, :] = cv2.GaussianBlur(face_roi[y1:y2, :], (25, 25), 0) // 2
    
    passed, reason = _advanced_liveness_check(img, img_blink, "blink")
    print(f"Result: passed={passed}, reason={reason}")
    if passed:
        print("✓ SUCCESS: Simulated blink challenge verified via fallback MAD or eye count difference!")
    else:
        print("❌ FAILED: Blink challenge failed to detect simulated blink.")
        
    # Test 3: Head Turn Left/Right (Simulating head turn by shifting the face location in action frame)
    print("\n--- Test 3: Turn Head Left ---")
    # Shift the face ROI slightly horizontally to simulate movement
    canvas = img.copy()
    shift = int(fw * 0.08)
    
    y_start, y_end = max(0, fy), min(img.shape[0], fy+fh)
    x_start_norm, x_end_norm = max(0, fx), min(img.shape[1], fx+fw)
    
    # Shift right (simulates user turned left, moving face center right in mirroring)
    x_start_shift = min(img.shape[1], x_start_norm + shift)
    x_end_shift = min(img.shape[1], x_end_norm + shift)
    
    # Save face ROI
    face_roi = img[y_start:y_end, x_start_norm:x_end_norm].copy()
    # Fill the original face spot with blurred/background-like pixels so saturation remains high
    canvas[y_start:y_end, x_start_norm:x_end_norm] = cv2.blur(img[y_start:y_end, x_start_norm:x_end_norm], (25, 25))
    # Paste shifted face
    canvas[y_start:y_end, x_start_shift:x_end_shift] = face_roi
    
    passed, reason = _advanced_liveness_check(img, canvas, "turn_left")
    print(f"Result: passed={passed}, reason={reason}")
    if passed:
        print("✓ SUCCESS: Turn head left challenge verified!")
    else:
        print("❌ FAILED: Turn head left challenge failed.")
        
    # Test 4: Extreme Head Turn (no face detected, checking fallback 3)
    print("\n--- Test 4: Extreme Head Turn (frame motion fallback) ---")
    # Create an image that has completely changed in the face area by heavily blurring it
    # This simulates a profile face or head rotated away where cascade fails, but preserves saturation
    img_extreme = img.copy()
    img_extreme[fy:fy+fh, fx:fx+fw] = cv2.GaussianBlur(img_extreme[fy:fy+fh, fx:fx+fw], (55, 55), 0)
    passed, reason = _advanced_liveness_check(img, img_extreme, "turn_right")
    print(f"Result: passed={passed}, reason={reason}")
    if passed:
        print("✓ SUCCESS: Extreme head turn verified via frame difference!")
    else:
        print("❌ FAILED: Extreme head turn challenge failed.")

if __name__ == "__main__":
    run_tests()
