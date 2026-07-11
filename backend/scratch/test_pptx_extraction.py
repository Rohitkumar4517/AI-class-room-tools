import io
from pptx import Presentation
from pptx.util import Inches
import sys
sys.path.insert(0, './backend')
from routes.notes_routes import _extract_text_from_pptx

# Create a presentation in memory
prs = Presentation()

# Add a blank slide
blank_slide_layout = prs.slide_layouts[6]
slide = prs.slides.add_slide(blank_slide_layout)

# 1. Add a shape with text
left = top = width = height = Inches(1)
txBox = slide.shapes.add_textbox(left, top, width, height)
tf = txBox.text_frame
tf.text = "Hello World"
p = tf.add_paragraph()
p.text = "This is second paragraph in text frame"

# 2. Add a table
rows = cols = 2
left = Inches(2)
top = Inches(2)
width = Inches(4)
height = Inches(2)
table_shape = slide.shapes.add_table(rows, cols, left, top, width, height)
table = table_shape.table
table.cell(0, 0).text = "Cell (0,0)"
table.cell(0, 1).text = "Cell (0,1)"
table.cell(1, 0).text = "Cell (1,0)"
table.cell(1, 1).text = "Cell (1,1)"

# 3. Add speaker notes
notes_slide = slide.notes_slide
notes_slide.notes_text_frame.text = "Remember to explain everything carefully."

# Save to bytes
pptx_io = io.BytesIO()
prs.save(pptx_io)
pptx_data = pptx_io.getvalue()

# Extract
extracted_text = _extract_text_from_pptx(pptx_data)
print("--- Extracted Text ---")
print(extracted_text)
print("----------------------")

# Assert statements to verify everything was extracted
assert "Hello World" in extracted_text, "Failed to extract text frame text"
assert "This is second paragraph in text frame" in extracted_text, "Failed to extract text frame paragraph"
assert "Cell (0,0)" in extracted_text, "Failed to extract table cell text"
assert "Remember to explain everything carefully." in extracted_text, "Failed to extract speaker notes"
print("SUCCESS: All PPTX components recursively extracted successfully!")
